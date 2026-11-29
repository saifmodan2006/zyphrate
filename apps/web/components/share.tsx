'use client';
import type { Result } from '@zyphrate/speedtest-sdk';
import { useEffect, useState } from 'react';
import { privateApi } from '../lib/account';
import { apiUrl } from '../lib/config';
import { Card, fmt } from './display';

export function ShareControls({ result }: { result: Result }) {
  const [link, setLink] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  async function create() {
    setPending(true);
    setMessage('');
    try {
      const receipt = await (
        await privateApi('reports/shares', {
          method: 'POST',
          body: JSON.stringify(result),
        })
      ).json();
      setLink(location.origin + '/share#' + receipt.token);
      setMessage('Anyone with this link can view the summary for seven days.');
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <Card title="Share a summary">
      <p>
        A signed-in account can create a seven-day link containing measured
        rates, latency, jitter and confidence. Keep the link if you may need to
        revoke access.
      </p>
      <div className="action-row">
        <button
          className="secondary"
          disabled={pending}
          onClick={() => void create()}
        >
          Create share link
        </button>
        {link && (
          <input
            aria-label="Share link"
            readOnly
            value={link}
            onFocus={(event) => event.target.select()}
          />
        )}
      </div>
      {message && <p role="status">{message}</p>}
    </Card>
  );
}
export function RevokeShare() {
  const [link, setLink] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  return (
    <Card title="Revoke a shared report">
      <form
        className="form-grid"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          setMessage('');
          try {
            const token = new URL(link).hash.slice(1);
            if (!/^[A-Za-z0-9_-]{43}$/.test(token))
              throw new Error('Enter the full Zyphrate share link.');
            await privateApi('reports/shares/' + token, { method: 'DELETE' });
            setLink('');
            setMessage(
              'Any matching link created by your account has been revoked.',
            );
          } catch (error) {
            setMessage((error as Error).message);
          } finally {
            setPending(false);
          }
        }}
      >
        <label>
          Share link
          <input
            type="url"
            required
            value={link}
            onChange={(event) => setLink(event.target.value)}
          />
        </label>
        <button className="secondary" disabled={pending}>
          Revoke link
        </button>
      </form>
      {message && <p role="status">{message}</p>}
    </Card>
  );
}
type Summary = Pick<
  Result,
  | 'downloadMbps'
  | 'uploadMbps'
  | 'idleMs'
  | 'jitterMs'
  | 'downloadLoadedMs'
  | 'uploadLoadedMs'
  | 'mode'
  | 'confidence'
>;
export function SharedView() {
  const [summary, setSummary] = useState<Summary>();
  const [status, setStatus] = useState('Reading shared report…');
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const value = location.hash.slice(1);
      if (!/^[A-Za-z0-9_-]{43}$/.test(value)) {
        setStatus('This report link is unavailable or expired.');
        return;
      }
      try {
        const response = await fetch(apiUrl + '/v1/reports/shares/' + value, {
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(9000),
          ]),
          cache: 'no-store',
          referrerPolicy: 'no-referrer',
        });
        if (!response.ok) throw new Error('Report unavailable.');
        setSummary(await response.json());
      } catch {
        if (!controller.signal.aborted)
          setStatus('This report link is unavailable or expired.');
      }
    }
    void load();
    return () => controller.abort();
  }, []);
  if (!summary) return <p role="status">{status}</p>;
  return (
    <Card title="Shared test measurements">
      <p>
        {summary.mode} mode · {summary.confidence} confidence
      </p>
      <ul>
        <li>Download {fmt(summary.downloadMbps)} Mbps</li>
        <li>Upload {fmt(summary.uploadMbps)} Mbps</li>
        <li>Idle HTTP RTT {fmt(summary.idleMs)} ms</li>
        <li>Jitter {fmt(summary.jitterMs)} ms</li>
        <li>
          Loaded download RTT{' '}
          {summary.downloadLoadedMs == null
            ? 'unavailable'
            : fmt(summary.downloadLoadedMs) + ' ms'}
        </li>
        <li>
          Loaded upload RTT{' '}
          {summary.uploadLoadedMs == null
            ? 'unavailable'
            : fmt(summary.uploadLoadedMs) + ' ms'}
        </li>
      </ul>
      <p>
        These measurements describe the device-to-server path tested by the
        person who shared the link.
      </p>
    </Card>
  );
}
