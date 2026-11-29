package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
)

const (
	mib        = 1 << 20
	maxRequest = 32 * mib
	maxBudget  = 256 * mib
	ttl        = 90 * time.Second
)

type session struct {
	owner     string
	expires   time.Time
	remaining int64
	active    int
}
type admission struct {
	owner string
	at    time.Time
	bytes int64
}
type engine struct {
	mu                   sync.Mutex
	sessions             map[[32]byte]*session
	pending              []admission
	daily                []admission
	sessionLimit         int64
	dailyLimit           int64
	origin, name, region string
	slots                chan struct{}
	payload              []byte
	down, up             atomic.Int64
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func newEngine(origin string) *engine {
	data := make([]byte, maxRequest)
	_, _ = rand.Read(data)
	return &engine{
		sessions: make(map[[32]byte]*session), origin: origin,
		name: env("SERVER_NAME", "Local measurement node"), region: env("SERVER_REGION", "Self-hosted"),
		slots: make(chan struct{}, 24), payload: data,
		sessionLimit: payloadLimit("SPEED_SESSION_MIB", maxBudget/mib, maxBudget/mib),
		dailyLimit:   payloadLimit("SPEED_DAILY_MIB", 0, 1024),
	}
}

func payloadLimit(key string, fallback, maximum int64) int64 {
	raw := os.Getenv(key)
	if raw == "" {
		return fallback * mib
	}
	value, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || value < 2 || value > maximum {
		slog.Error("invalid payload limit", "setting", key)
		os.Exit(1)
	}
	return value * mib
}

func jsonReply(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}

func fail(w http.ResponseWriter, status int, msg string) {
	jsonReply(w, status, map[string]string{"error": msg})
}

func client(r *http.Request) string {
	ip, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return ip
}

func (e *engine) create(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Budget int64 `json:"budgetBytes"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 512))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&input) != nil || decoder.Decode(new(any)) != io.EOF || input.Budget < 2*mib || input.Budget > e.sessionLimit {
		fail(w, 400, "Invalid data budget")
		return
	}
	owner, now := client(r), time.Now()
	e.mu.Lock()
	defer e.mu.Unlock()
	count := 0
	for id, s := range e.sessions {
		if now.After(s.expires) && s.active == 0 {
			delete(e.sessions, id)
			continue
		}
		if s.owner == owner {
			count++
		}
	}
	recent := e.pending[:0]
	var nodeBudget, ownerBudget int64
	for _, request := range e.pending {
		if now.Sub(request.at) < time.Minute {
			recent = append(recent, request)
			nodeBudget += request.bytes
			if request.owner == owner {
				ownerBudget += request.bytes
			}
		}
	}
	e.pending = recent
	if count >= 8 || len(e.sessions) >= 160 || len(e.pending) >= 96 || len(e.slots) >= cap(e.slots)-2 ||
		nodeBudget+input.Budget > 2048*mib || ownerBudget+input.Budget > 768*mib {
		w.Header().Set("Retry-After", "30")
		fail(w, 429, "Measurement server is busy. Try again shortly.")
		return
	}
	if e.dailyLimit > 0 {
		today := e.daily[:0]
		var used int64
		for _, request := range e.daily {
			if now.Sub(request.at) < 24*time.Hour {
				today = append(today, request)
				used += request.bytes
			}
		}
		e.daily = today
		if used+input.Budget > e.dailyLimit {
			if len(e.daily) > 0 {
				w.Header().Set("Retry-After", strconv.Itoa(int(time.Until(e.daily[0].at.Add(24*time.Hour)).Seconds()+1)))
			}
			fail(w, 429, "The preview has reached its daily test allowance.")
			return
		}
		e.daily = append(e.daily, admission{at: now, bytes: input.Budget})
	}
	tokenBytes := make([]byte, 32)
	_, _ = rand.Read(tokenBytes)
	token := hex.EncodeToString(tokenBytes)
	e.pending = append(e.pending, admission{owner: owner, at: now, bytes: input.Budget})
	e.sessions[sha256.Sum256([]byte(token))] = &session{owner: owner, expires: now.Add(ttl), remaining: input.Budget}
	jsonReply(w, 201, map[string]any{"token": token, "expiresInSeconds": int(ttl.Seconds()), "maxRequestBytes": maxRequest})
}

func (e *engine) reserve(w http.ResponseWriter, r *http.Request, size int64) (func(), bool) {
	token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if !ok || len(token) != 64 {
		fail(w, 401, "Measurement session required")
		return nil, false
	}
	select {
	case e.slots <- struct{}{}:
	default:
		fail(w, 503, "Server at capacity")
		return nil, false
	}
	e.mu.Lock()
	s := e.sessions[sha256.Sum256([]byte(token))]
	status := 0
	switch {
	case s == nil || s.owner != client(r) || time.Now().After(s.expires):
		status = 401
	case s.active >= 4:
		status = 429
	case size > s.remaining:
		status = 413
	default:
		s.active++
		s.remaining -= size
	}
	e.mu.Unlock()
	if status != 0 {
		<-e.slots
		fail(w, status, "Session unavailable or limit exceeded")
		return nil, false
	}
	return func() { e.mu.Lock(); s.active--; e.mu.Unlock(); <-e.slots }, true
}

func (e *engine) download(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		w.Header().Set("Allow", "GET")
		fail(w, http.StatusMethodNotAllowed, "Use GET for downloads")
		return
	}
	size, err := strconv.ParseInt(r.URL.Query().Get("bytes"), 10, 64)
	if err != nil || size < 1 || size > maxRequest {
		fail(w, 400, "Invalid byte count")
		return
	}
	done, ok := e.reserve(w, r, size)
	if !ok {
		return
	}
	defer done()
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Header().Set("Content-Length", strconv.FormatInt(size, 10))
	w.Header().Set("X-Accel-Buffering", "no")
	const block = 64 * 1024
	for offset := int64(0); offset < size; {
		if r.Context().Err() != nil {
			return
		}
		end := min(offset+block, size)
		n, err := w.Write(e.payload[offset:end])
		e.down.Add(int64(n))
		offset += int64(n)
		if err != nil || n == 0 {
			return
		}
	}
}

func (e *engine) upload(w http.ResponseWriter, r *http.Request) {
	size, err := strconv.ParseInt(r.URL.Query().Get("bytes"), 10, 64)
	if err != nil || size < 1 || size > maxRequest || (r.ContentLength >= 0 && r.ContentLength != size) {
		fail(w, 400, "Invalid upload size")
		return
	}
	done, ok := e.reserve(w, r, size)
	if !ok {
		return
	}
	defer done()
	n, err := io.Copy(io.Discard, http.MaxBytesReader(w, r.Body, size))
	e.up.Add(n)
	if err != nil || n != size {
		fail(w, 400, "Upload length did not match reservation")
		return
	}
	jsonReply(w, 200, map[string]int64{"acceptedBytes": n})
}

func (e *engine) info(w http.ResponseWriter, r *http.Request) {
	jsonReply(w, 200, map[string]any{"name": e.name, "region": e.region, "busy": len(e.slots) >= cap(e.slots)-2, "maxBudgetBytes": e.sessionLimit, "maxRequestBytes": maxRequest, "packetLoss": false, "protocol": r.Proto})
}

func (e *engine) handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, _ *http.Request) { jsonReply(w, 200, map[string]string{"status": "ok"}) })
	mux.HandleFunc("GET /ready", func(w http.ResponseWriter, r *http.Request) {
		if len(e.slots) >= cap(e.slots)-2 {
			fail(w, 503, "Transfer capacity exceeded")
			return
		}
		e.info(w, r)
	})
	mux.HandleFunc("GET /v1/ping", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(204) })
	mux.HandleFunc("GET /v1/capabilities", e.info)
	mux.HandleFunc("GET /v1/server-info", e.info)
	mux.HandleFunc("POST /v1/test-sessions", e.create)
	mux.HandleFunc("GET /v1/download", e.download)
	mux.HandleFunc("POST /v1/upload", e.upload)
	mux.HandleFunc("GET /metrics", func(w http.ResponseWriter, _ *http.Request) {
		_, _ = io.WriteString(w, "# TYPE zyphrate_download_bytes_total counter\nzyphrate_download_bytes_total "+strconv.FormatInt(e.down.Load(), 10)+"\n# TYPE zyphrate_upload_bytes_total counter\nzyphrate_upload_bytes_total "+strconv.FormatInt(e.up.Load(), 10)+"\n# TYPE zyphrate_active_transfers gauge\nzyphrate_active_transfers "+strconv.Itoa(len(e.slots))+"\n")
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store, no-transform")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Vary", "Origin")
		origin := r.Header.Get("Origin")
		if origin != "" {
			allowed := false
			for _, value := range strings.Split(e.origin, ",") {
				if origin == strings.TrimSpace(value) {
					allowed = true
					break
				}
			}
			if !allowed {
				fail(w, 403, "Origin unavailable")
				return
			}
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Timing-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
			w.Header().Set("Access-Control-Max-Age", "600")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(204)
			return
		}
		mux.ServeHTTP(w, r)
	})
}

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	e := newEngine(env("WEB_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"))
	server := &http.Server{Addr: env("SPEED_ADDR", ":8080"), Handler: e.handler(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 25 * time.Second, WriteTimeout: 25 * time.Second, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 16 * 1024}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	go func() {
		<-ctx.Done()
		deadline, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = server.Shutdown(deadline)
	}()
	logger.Info("measurement server listening", "address", server.Addr)
	if err := server.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		logger.Error("listener failed", "error", err)
		os.Exit(1)
	}
}
