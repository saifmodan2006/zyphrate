'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ping } from '@zyphrate/speedtest-sdk';
import { Card, fmt } from './data';
import { apiUrl, intelligence, servers } from '../lib/config';
import { clearResults } from '../lib/history';

const nodes = servers();
export function Calculator() {
  const [size, setSize] = useState('1000');
  const [speed, setSpeed] = useState('100');
  const seconds =
    Number(speed) > 0 && Number(size) > 0
      ? (Number(size) * 8) / Number(speed)
      : null;
  return (
    <Card title="Transfer time and unit conversion">
      <div className="form-grid">
        <label>
          File size (MB)
          <input
            type="number"
            min="0.01"
            step="any"
            value={size}
            onChange={(event) => setSize(event.target.value)}
          />
        </label>
        <label>
          Transfer speed (Mbps)
          <input
            type="number"
            min="0.01"
            step="any"
            value={speed}
            onChange={(event) => setSpeed(event.target.value)}
          />
        </label>
      </div>
      <p aria-live="polite">
        Estimated transfer time {fmt(seconds)} seconds ·{' '}
        {fmt(Number(speed) / 8, 2)} MB/s. Uses decimal megabytes and excludes
        protocol overhead.
      </p>
    </Card>
  );
}
type DNS = {
  location: string;
  results: {
    resolver: string;
    ms: number | null;
    answers?: string[];
    error?: string;
  }[];
};
export function DNSView() {
  const [domain, setDomain] = useState('');
  const [record, setRecord] = useState('A');
  const [output, setOutput] = useState<DNS>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  return (
    <>
      <Card title="Query configured resolvers">
        <form
          className="form-grid"
          onSubmit={async (event) => {
            event.preventDefault();
            setPending(true);
            setOutput(undefined);
            setError('');
            try {
              setOutput(
                await (
                  await intelligence('dns-test', { domain, record })
                ).json(),
              );
            } catch (error) {
              setError((error as Error).message);
            } finally {
              setPending(false);
            }
          }}
        >
          <label>
            Public domain
            <input
              placeholder="example.com"
              value={domain}
              maxLength={253}
              onChange={(event) => setDomain(event.target.value.trim())}
              required
            />
          </label>
          <label>
            Record type
            <select
              value={record}
              onChange={(event) => setRecord(event.target.value)}
            >
              {['A', 'AAAA', 'MX', 'TXT'].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <button className="primary" disabled={pending}>
            {pending ? 'Querying…' : 'Benchmark DNS'}
          </button>
        </form>
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
      </Card>
      {output && (
        <Card title="Resolver responses">
          <p>{output.location}</p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Resolver</th>
                  <th scope="col">Duration (ms)</th>
                  <th scope="col">Answer</th>
                </tr>
              </thead>
              <tbody>
                {output.results.map((item) => (
                  <tr key={item.resolver}>
                    <td>{item.resolver}</td>
                    <td>{fmt(item.ms, 2)}</td>
                    <td>{item.answers?.join(', ') ?? item.error}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
type Probe = { time: string; ms: number | null; server: string };
export function Monitor() {
  const [node, setNode] = useState(nodes[0]?.id ?? '');
  const [running, setRunning] = useState(false);
  const [interval, setIntervalSec] = useState('30');
  const [probes, setProbes] = useState<Probe[]>([]);
  const server = nodes.find((item) => item.id === node);
  useEffect(() => {
    if (!running || !server) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      if (!document.hidden && server) {
        let ms: number | null = null;
        const time = new Date().toLocaleTimeString();
        try {
          ms = await ping(server, controller.signal);
        } catch {}
        if (!controller.signal.aborted)
          setProbes((items) =>
            [{ time, ms, server: server.label }, ...items].slice(0, 120),
          );
      }
      if (!controller.signal.aborted)
        timer = setTimeout(check, Number(interval) * 1000);
    }
    void check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [running, interval, server]);
  return (
    <>
      <Card title="Browser availability monitor">
        <p>
          This checks HTTP availability to a configured node. Probes pause while
          this tab is hidden and end when the page closes. A failed probe
          indicates an unreachable test endpoint.
        </p>
        <div className="data-controls">
          <label>
            Node
            <select
              disabled={running}
              value={node}
              onChange={(event) => setNode(event.target.value)}
            >
              {nodes.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Interval
            <select
              disabled={running}
              value={interval}
              onChange={(event) => setIntervalSec(event.target.value)}
            >
              <option value="15">15 seconds</option>
              <option value="30">30 seconds</option>
              <option value="60">60 seconds</option>
            </select>
          </label>
          <button
            className="primary"
            disabled={!server}
            onClick={() => setRunning(!running)}
          >
            {running ? 'Stop monitoring' : 'Start monitoring'}
          </button>
        </div>
      </Card>
      <Card title="Recent probes">
        {probes.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">Node</th>
                  <th scope="col">HTTP RTT</th>
                  <th scope="col">Availability</th>
                </tr>
              </thead>
              <tbody>
                {probes.map((sample, index) => (
                  <tr key={index}>
                    <td>{sample.time}</td>
                    <td>{sample.server}</td>
                    <td>{sample.ms == null ? '—' : fmt(sample.ms) + ' ms'}</td>
                    <td>{sample.ms == null ? 'Unreachable' : 'Reached'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No probes recorded in this session.</p>
        )}
      </Card>
    </>
  );
}
export function StatusView() {
  const [status, setStatus] = useState<{ name: string; status: string }[]>();
  const [pending, setPending] = useState(false);
  async function check() {
    setPending(true);
    const targets = [
      ...nodes.map((node) => ({ name: node.label, url: node.url + '/ready' })),
      { name: 'Intelligence API', url: apiUrl + '/ready' },
    ];
    setStatus(
      await Promise.all(
        targets.map(async (target) => {
          try {
            const response = await fetch(target.url, {
              cache: 'no-store',
              signal: AbortSignal.timeout(3500),
            });
            return {
              name: target.name,
              status: response.ok ? 'Ready' : 'HTTP ' + response.status,
            };
          } catch {
            return {
              name: target.name,
              status: 'Unreachable from this browser',
            };
          }
        }),
      ),
    );
    setPending(false);
  }
  return (
    <Card title="Client-facing readiness">
      <button className="primary" disabled={pending} onClick={check}>
        {pending ? 'Checking…' : 'Check service status'}
      </button>
      {status && (
        <ul>
          {status.map((item) => (
            <li key={item.name}>
              {item.name} · {item.status}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
function subscribeTheme(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, {
    attributeFilter: ['data-theme'],
  });
  return () => observer.disconnect();
}
export function SettingsView() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    () => document.documentElement.dataset.theme || 'system',
    () => 'system',
  );
  const [message, setMessage] = useState('');
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <Card title="Appearance">
        <div className="form-grid">
          <label>
            Color theme
            <select
              value={theme}
              onChange={(event) => {
                const value = event.target.value;
                document.documentElement.dataset.theme = value;
                try {
                  localStorage.setItem('zyphrate-theme', value);
                } catch {
                  setMessage('The theme could not be saved on this device.');
                }
              }}
            >
              <option value="system">System</option>
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </label>
        </div>
      </Card>
      <Card title="Browser data">
        <p>Deleting browser history removes every test saved on this device.</p>
        {confirm ? (
          <div className="action-row">
            <button
              className="primary"
              onClick={async () => {
                try {
                  await clearResults();
                  setMessage('Browser history cleared.');
                } catch {
                  setMessage('Browser history could not be cleared.');
                }
                setConfirm(false);
              }}
            >
              Delete local tests
            </button>
            <button className="secondary" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button className="secondary" onClick={() => setConfirm(true)}>
            Clear browser history
          </button>
        )}
        {message && <p role="status">{message}</p>}
      </Card>
    </>
  );
}
export function PrivacyView() {
  const [context, setContext] = useState<{
    secure: boolean;
    protocol: string;
    worker: boolean;
    webrtc: boolean;
  }>();
  return (
    <>
      <Card title="What your browser exposes">
        <button
          className="primary"
          onClick={() =>
            setContext({
              secure: window.isSecureContext,
              protocol: location.protocol,
              worker: 'Worker' in window,
              webrtc: 'RTCPeerConnection' in window,
            })
          }
        >
          Inspect this browser
        </button>
        {context && (
          <ul>
            <li>
              Page transport · {context.protocol.replace(':', '').toUpperCase()}
            </li>
            <li>Secure browser context · {context.secure ? 'Yes' : 'No'}</li>
            <li>Worker API · {context.worker ? 'Available' : 'Unavailable'}</li>
            <li>WebRTC API · {context.webrtc ? 'Available' : 'Unavailable'}</li>
          </ul>
        )}
        <p>
          These checks run on this page. WebRTC API support alone says nothing
          about address exposure, and a secure browser context can include
          loopback HTTP.
        </p>
      </Card>
      <Card title="Control your data">
        <p>
          Guest results are stored in this browser. Account sync and server-side
          analysis require a separate action.
        </p>
        <p>
          <Link href="/settings">Manage browser history</Link> ·{' '}
          <Link href="/legal/privacy">Read the privacy policy</Link>
        </p>
      </Card>
    </>
  );
}
export function WebLens() {
  const [node, setNode] = useState(nodes[0]?.id ?? '');
  const [result, setResult] = useState<{
    ms: number;
    status: number;
    protocol?: string;
    dns?: number;
    tcp?: number;
    tls?: number;
    firstByte?: number;
    transfer?: number;
  }>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  return (
    <Card title="Inspect a configured endpoint">
      <p>
        This reads browser resource timings for a configured measurement node.
        Zero or missing phase timings can indicate a reused connection or
        restricted cross-origin visibility.
      </p>
      <div className="data-controls">
        <label>
          Node
          <select
            disabled={pending}
            value={node}
            onChange={(event) => setNode(event.target.value)}
          >
            {nodes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <button
          className="primary"
          disabled={!node || pending}
          onClick={async () => {
            const target = nodes.find((item) => item.id === node);
            if (!target) return;
            setPending(true);
            setResult(undefined);
            setError('');
            const url =
              target.url.replace(/\/$/, '') +
              '/health?t=' +
              crypto.randomUUID();
            const start = performance.now();
            try {
              const response = await fetch(url, {
                cache: 'no-store',
                signal: AbortSignal.timeout(5000),
                credentials: 'omit',
                redirect: 'error',
              });
              await response.arrayBuffer();
              const ms = performance.now() - start;
              const entry = performance.getEntriesByName(url).at(-1) as
                | PerformanceResourceTiming
                | undefined;
              setResult({
                ms,
                status: response.status,
                protocol: entry?.nextHopProtocol,
                dns: entry?.domainLookupEnd
                  ? entry.domainLookupEnd - entry.domainLookupStart
                  : undefined,
                tcp: entry?.connectEnd
                  ? (entry.secureConnectionStart || entry.connectEnd) -
                    entry.connectStart
                  : undefined,
                tls: entry?.secureConnectionStart
                  ? entry.connectEnd - entry.secureConnectionStart
                  : undefined,
                firstByte: entry?.responseStart
                  ? entry.responseStart - entry.requestStart
                  : undefined,
                transfer: entry?.responseStart
                  ? entry.responseEnd - entry.responseStart
                  : undefined,
              });
            } catch {
              setError('The configured endpoint was unreachable.');
            } finally {
              setPending(false);
            }
          }}
        >
          Measure request
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {result && (
        <ul>
          <li>
            HTTP status {result.status} · total {fmt(result.ms)} ms · protocol{' '}
            {result.protocol || 'unavailable'}
          </li>
          {Object.entries({
            DNS: result.dns,
            TCP: result.tcp,
            TLS: result.tls,
            'Time to first byte': result.firstByte,
            Transfer: result.transfer,
          }).map(([label, value]) => (
            <li key={label}>
              {label} · {value == null ? 'unavailable' : fmt(value) + ' ms'}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
