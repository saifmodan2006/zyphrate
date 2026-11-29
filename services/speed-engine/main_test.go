package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

func sessionFor(t *testing.T, server *httptest.Server, size int) string {
	t.Helper()
	response, err := server.Client().Post(server.URL+"/v1/test-sessions", "application/json", strings.NewReader(fmt.Sprintf("{\"budgetBytes\":%d}", size)))
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != 201 {
		t.Fatalf("session status %d", response.StatusCode)
	}
	var result struct{ Token string }
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		t.Fatal(err)
	}
	return result.Token
}

func send(t *testing.T, s *httptest.Server, method, path, token string, body io.Reader) *http.Response {
	t.Helper()
	request, err := http.NewRequest(method, s.URL+path, body)
	if err != nil {
		t.Fatal(err)
	}
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}
	response, err := s.Client().Do(request)
	if err != nil {
		t.Fatal(err)
	}
	return response
}

func TestPreviewPayloadLimits(t *testing.T) {
	t.Setenv("SPEED_SESSION_MIB", "8")
	t.Setenv("SPEED_DAILY_MIB", "10")
	server := httptest.NewServer(newEngine("").handler())
	defer server.Close()

	requestBudget := func(size int) int {
		t.Helper()
		response := send(t, server, "POST", "/v1/test-sessions", "", strings.NewReader(fmt.Sprintf("{\"budgetBytes\":%d}", size)))
		defer response.Body.Close()
		return response.StatusCode
	}
	if got := requestBudget(9 * mib); got != 400 {
		t.Fatalf("oversized request returned %d", got)
	}
	sessionFor(t, server, 8*mib)
	sessionFor(t, server, 2*mib)
	if got := requestBudget(2 * mib); got != 429 {
		t.Fatalf("exhausted daily allowance returned %d", got)
	}
}

func TestTransfersOverTCP(t *testing.T) {
	e := newEngine("https://web.example")
	s := httptest.NewServer(e.handler())
	defer s.Close()
	token := sessionFor(t, s, 2*mib)
	got := send(t, s, "GET", "/v1/download?bytes=1048576", token, nil)
	data, err := io.ReadAll(got.Body)
	got.Body.Close()
	if err != nil || len(data) != mib || got.StatusCode != 200 || got.Header.Get("Cache-Control") != "no-store, no-transform" || got.Header.Get("Content-Encoding") != "" {
		t.Fatalf("download: len=%d HTTP=%d err=%v", len(data), got.StatusCode, err)
	}
	reply := send(t, s, "POST", "/v1/upload?bytes=1048576", token, bytes.NewReader(data))
	var ack struct {
		AcceptedBytes int `json:"acceptedBytes"`
	}
	err = json.NewDecoder(reply.Body).Decode(&ack)
	reply.Body.Close()
	if err != nil || ack.AcceptedBytes != mib || reply.StatusCode != 200 {
		t.Fatalf("upload: ack=%d HTTP=%d err=%v", ack.AcceptedBytes, reply.StatusCode, err)
	}
	limited := send(t, s, "GET", "/v1/download?bytes=1", token, nil)
	defer limited.Body.Close()
	if limited.StatusCode != 413 {
		t.Fatalf("exhausted budget HTTP %d", limited.StatusCode)
	}
	if e.down.Load() != mib || e.up.Load() != mib {
		t.Fatal("transfer counters did not match byte counts")
	}
}

func TestValidationAndOrigin(t *testing.T) {
	e := newEngine("https://web.example")
	s := httptest.NewServer(e.handler())
	defer s.Close()
	token := sessionFor(t, s, 2*mib)
	for _, tc := range []struct {
		method, path, token, body string
		status                    int
	}{
		{"GET", "/v1/download?bytes=1", "", "", 401},
		{"GET", "/v1/download?bytes=33554433", token, "", 400},
		{"HEAD", "/v1/download?bytes=1", token, "", 405},
		{"POST", "/v1/upload?bytes=4", token, "abc", 400},
		{"POST", "/v1/test-sessions", "", "{\"budgetBytes\":1}", 400},
		{"POST", "/v1/test-sessions", "", "{\"budgetBytes\":2097152}{}", 400},
	} {
		response := send(t, s, tc.method, tc.path, tc.token, strings.NewReader(tc.body))
		response.Body.Close()
		if response.StatusCode != tc.status {
			t.Errorf("%s %s returned %d, want %d", tc.method, tc.path, response.StatusCode, tc.status)
		}
	}
	for _, origin := range []string{"https://web.example", "https://other.example"} {
		request := httptest.NewRequest("OPTIONS", "/v1/download", nil)
		request.Header.Set("Origin", origin)
		out := httptest.NewRecorder()
		e.handler().ServeHTTP(out, request)
		want := 403
		if origin == "https://web.example" {
			want = 204
		}
		if out.Code != want {
			t.Errorf("origin %s returned %d", origin, out.Code)
		}
	}
}

func TestConcurrentQuotaAndExpiration(t *testing.T) {
	e := newEngine("")
	s := httptest.NewServer(e.handler())
	defer s.Close()
	token := sessionFor(t, s, 2*mib)
	var wg sync.WaitGroup
	statuses := make(chan int, 4)
	for i := 0; i < 4; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			request, _ := http.NewRequest("GET", s.URL+"/v1/download?bytes=1048576", nil)
			request.Header.Set("Authorization", "Bearer "+token)
			response, err := s.Client().Do(request)
			if err != nil {
				statuses <- 0
				return
			}
			_, _ = io.Copy(io.Discard, response.Body)
			response.Body.Close()
			statuses <- response.StatusCode
		}()
	}
	wg.Wait()
	close(statuses)
	success := 0
	for status := range statuses {
		if status == 200 {
			success++
		} else if status != 413 {
			t.Errorf("unexpected status %d", status)
		}
	}
	if success != 2 {
		t.Fatalf("successful downloads = %d, want 2", success)
	}
	e.mu.Lock()
	for _, value := range e.sessions {
		value.expires = time.Now().Add(-time.Second)
	}
	e.mu.Unlock()
	response := send(t, s, "GET", "/v1/download?bytes=1", token, nil)
	response.Body.Close()
	if response.StatusCode != 401 {
		t.Fatalf("expired session status %d", response.StatusCode)
	}
	// Reading the last byte can finish before the handler releases its slot.
	s.Close()
	if active := len(e.slots); active != 0 {
		t.Fatalf("active transfer slots after shutdown = %d, want 0", active)
	}
}

func TestSessionRateLimitAndReadiness(t *testing.T) {
	e := newEngine("")
	s := httptest.NewServer(e.handler())
	defer s.Close()
	for i := 0; i < 8; i++ {
		sessionFor(t, s, 2*mib)
	}
	result := send(t, s, "POST", "/v1/test-sessions", "", strings.NewReader("{\"budgetBytes\":2097152}"))
	result.Body.Close()
	if result.StatusCode != 429 || result.Header.Get("Retry-After") == "" {
		t.Fatalf("rate limit status %d", result.StatusCode)
	}
	for i := 0; i < cap(e.slots)-2; i++ {
		e.slots <- struct{}{}
	}
	result = send(t, s, "GET", "/ready", "", nil)
	result.Body.Close()
	if result.StatusCode != 503 {
		t.Fatalf("readiness status %d", result.StatusCode)
	}
}
