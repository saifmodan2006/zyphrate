'use client';
import type { Result } from '@zyphrate/speedtest-sdk';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { downloadFile, getResult, listResults } from '../lib/history';
import { intelligence } from '../lib/config';
import { privateApi } from '../lib/account';
import { ShareControls } from './share';
import { Card, fmt } from './display';
export { Card, fmt, PageTitle } from './display';

const Chart = dynamic(
  () => import('./result-chart').then((module) => module.ResultChart),
  { ssr: false, loading: () => <p role="status">Loading chart…</p> },
);
const date = (value: string) => new Date(value).toLocaleString();

export function Empty() {
  return (
    <div className="panel empty">
      <strong>No matching saved measurements</strong>
      <p>Run a test to start collecting connection history.</p>
      <Link className="primary" href="/#speed-test">
        Open speed test
      </Link>
    </div>
  );
}
export function useHistory() {
  const [rows, setRows] = useState<Result[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    listResults()
      .then(setRows)
      .catch(() => setError('Could not read browser history.'));
  }, []);
  return { rows, error };
}
export function HistoryPicker({
  rows,
  value,
  select,
  label = 'Saved measurement',
}: {
  rows: Result[];
  value: string;
  select: (id: string) => void;
  label?: string;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => select(event.target.value)}>
        {rows.map((row) => (
          <option value={row.id} key={row.id}>
            {date(row.timestamp)} · {row.server}
          </option>
        ))}
      </select>
    </label>
  );
}
function ResultsTable({ rows }: { rows: Result[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {[
              'Date',
              'Server',
              'Down (Mbps)',
              'Up (Mbps)',
              'Idle (ms)',
              'Jitter (ms)',
              'Confidence',
            ].map((label) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>
                <Link href={'/results/' + row.id}>{date(row.timestamp)}</Link>
              </td>
              <td>{row.server}</td>
              <td>{fmt(row.downloadMbps)}</td>
              <td>{fmt(row.uploadMbps)}</td>
              <td>{fmt(row.idleMs)}</td>
              <td>{fmt(row.jitterMs)}</td>
              <td>{row.confidence}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export async function makePDF(rows: Result[]) {
  const report = await intelligence('reports', { results: rows });
  downloadFile(await report.blob(), 'zyphrate-report.pdf', 'application/pdf');
}
export function HistoryView({
  view,
}: {
  view: 'dashboard' | 'history' | 'analytics' | 'reports';
}) {
  const { rows, error } = useHistory();
  const [range, setRange] = useState('30');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [message, setMessage] = useState('');
  const [summary, setSummary] = useState<{
    count: number;
    median: { download: number; upload: number };
    average: { idle: number; jitter: number };
  }>();
  const [pending, setPending] = useState(false);
  const [clock] = useState(Date.now);
  const filtered =
    rows?.filter((row) => {
      const measured = Date.parse(row.timestamp);
      if (range === 'all') return true;
      if (range !== 'custom')
        return measured >= clock - Number(range) * 86400000;
      return (
        (!start || measured >= Date.parse(start + 'T00:00')) &&
        (!end || measured <= Date.parse(end + 'T23:59:59.999'))
      );
    }) ?? [];
  const latest = filtered[0];
  if (error)
    return (
      <p role="alert" className="notice error">
        {error}
      </p>
    );
  if (!rows) return <p role="status">Reading browser history…</p>;
  if (!rows.length) return <Empty />;
  const chart = [...filtered]
    .reverse()
    .slice(-150)
    .map((row) => ({
      name: new Date(row.timestamp).toLocaleDateString(),
      download: row.downloadMbps,
      upload: row.uploadMbps,
    }));
  async function action(run: () => Promise<void>) {
    setPending(true);
    setMessage('');
    try {
      await run();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setPending(false);
    }
  }
  function csv() {
    // Export numeric fields and the ISO timestamp so labels cannot be interpreted as formulas.
    const fields = filtered.map((row) =>
      [
        row.timestamp,
        row.downloadMbps,
        row.uploadMbps,
        row.idleMs,
        row.jitterMs,
        row.downloadLoadedMs,
        row.uploadLoadedMs,
      ].join(','),
    );
    downloadFile(
      [
        'timestamp,download_mbps,upload_mbps,idle_ms,jitter_ms,download_loaded_ms,upload_loaded_ms',
        ...fields,
      ].join('\r\n'),
      'zyphrate-results.csv',
      'text/csv',
    );
  }
  return (
    <>
      <div className="data-controls">
        <label>
          Date range
          <select
            value={range}
            onChange={(event) => {
              setRange(event.target.value);
              setSummary(undefined);
            }}
          >
            <option value="1">Last 24 hours</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="all">All results</option>
            <option value="custom">Custom range</option>
          </select>
        </label>
        {range === 'custom' && (
          <>
            <label>
              Start date
              <input
                type="date"
                value={start}
                onChange={(event) => {
                  setStart(event.target.value);
                  setSummary(undefined);
                }}
              />
            </label>
            <label>
              End date
              <input
                type="date"
                value={end}
                onChange={(event) => {
                  setEnd(event.target.value);
                  setSummary(undefined);
                }}
              />
            </label>
          </>
        )}
        {latest && (
          <>
            <button className="secondary" onClick={csv}>
              Export CSV
            </button>
            <button
              className="secondary"
              onClick={() =>
                downloadFile(
                  JSON.stringify(filtered, null, 2),
                  'zyphrate-results.json',
                  'application/json',
                )
              }
            >
              Export JSON
            </button>
            <button
              className="secondary"
              disabled={pending}
              onClick={() => action(() => makePDF(filtered.slice(0, 366)))}
            >
              Generate PDF
            </button>
          </>
        )}
      </div>
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      {!latest ? (
        <Empty />
      ) : (
        <>
          {view === 'dashboard' && (
            <Card title="Last measured">
              <div className="metric-grid">
                <Readout
                  name="Download"
                  value={latest.downloadMbps}
                  unit="Mbps"
                />
                <Readout name="Upload" value={latest.uploadMbps} unit="Mbps" />
                <Readout name="Idle HTTP RTT" value={latest.idleMs} unit="ms" />
                <Readout name="Jitter" value={latest.jitterMs} unit="ms" />
              </div>
              <p>
                {date(latest.timestamp)} · {latest.server} · {latest.confidence}{' '}
                confidence
              </p>
            </Card>
          )}
          {view === 'reports' ? (
            <Card title="Connection report">
              <p>
                Includes up to 366 selected results, summary measures,
                confidence and the last ten daily averages. Generating a PDF
                sends these selected measurements to the intelligence API.
              </p>
            </Card>
          ) : (
            view !== 'history' && (
              <Card title="Download and upload over time">
                <Chart rows={chart} />
                <p>
                  The chart shows up to 150 recent results. Download is solid
                  and upload is dashed.
                </p>
                {view === 'analytics' && (
                  <>
                    <button
                      className="secondary"
                      disabled={pending}
                      onClick={() =>
                        action(async () =>
                          setSummary(
                            await (
                              await intelligence('analytics', {
                                results: filtered.slice(0, 366),
                              })
                            ).json(),
                          ),
                        )
                      }
                    >
                      Analyze selected results
                    </button>
                    {summary && (
                      <p>
                        Analyzed {summary.count} tests. Median download{' '}
                        {fmt(summary.median.download)} Mbps. Median upload{' '}
                        {fmt(summary.median.upload)} Mbps. Mean HTTP RTT{' '}
                        {fmt(summary.average.idle)} ms. Mean jitter{' '}
                        {fmt(summary.average.jitter)} ms.
                      </p>
                    )}
                  </>
                )}
              </Card>
            )
          )}
          <Card title={`Browser history · ${filtered.length} results`}>
            <ResultsTable rows={filtered.slice(0, 100)} />
            {filtered.length > 100 && (
              <p>
                The table shows the newest 100 measurements. CSV and JSON
                include the full selection.
              </p>
            )}
          </Card>
        </>
      )}
    </>
  );
}
function Readout({
  name,
  value,
  unit,
}: {
  name: string;
  value: number | null | undefined;
  unit: string;
}) {
  return (
    <div className="metric">
      <span>{name}</span>
      <strong>
        {fmt(value)} <small>{value == null ? '' : unit}</small>
      </strong>
    </div>
  );
}
type Finding = {
  title: string;
  evidence: string;
  confidence: string;
  alternatives: string;
  followUp: string;
};
export type Diagnosis = {
  quality: {
    score: number;
    classification: string;
    completeness: number;
    version: string;
  };
  findings: Finding[];
  stages: { name: string; status: string }[];
  activities: { name: string; score: number; criteria: string[] }[];
};
export function Findings({ findings }: { findings: Finding[] }) {
  return findings.length ? (
    <div className="stack">
      {findings.map((finding) => (
        <div className="notice" key={finding.title}>
          <h3>{finding.title}</h3>
          <p>
            {finding.evidence} Confidence is {finding.confidence}.
          </p>
          <p>
            Other explanations include{' '}
            {finding.alternatives.charAt(0).toLowerCase() +
              finding.alternatives.slice(1)}
          </p>
          <p>{finding.followUp}</p>
        </div>
      ))}
    </div>
  ) : (
    <p>No diagnostic rule was triggered by the selected measurements.</p>
  );
}
export function ResultView({ id }: { id: string }) {
  const [row, setRow] = useState<Result | null>();
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [score, setScore] = useState<Diagnosis['quality']>();
  useEffect(() => {
    getResult(id)
      .then((result) => setRow(result ?? null))
      .catch(() => {
        setRow(null);
        setMessage('Could not read browser history.');
      });
  }, [id]);
  if (row === undefined) return <p role="status">Reading measurement…</p>;
  if (!row)
    return (
      <>
        <p className="notice">
          {message || 'This result is not saved in this browser.'}
        </p>
        <Link className="secondary" href="/history">
          Open local history
        </Link>
      </>
    );
  const result = row;
  async function run(action: () => Promise<void>) {
    setPending(true);
    setMessage('');
    try {
      await action();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <Card title={`${row.server} · ${date(row.timestamp)}`}>
        <div className="metric-grid">
          <Readout name="Download" value={row.downloadMbps} unit="Mbps" />
          <Readout name="Upload" value={row.uploadMbps} unit="Mbps" />
          <Readout name="Idle HTTP RTT" value={row.idleMs} unit="ms" />
          <Readout name="Jitter" value={row.jitterMs} unit="ms" />
        </div>
        <p>
          HTTP latency min {fmt(row.minMs)}, mean {fmt(row.meanMs)}, P95{' '}
          {fmt(row.p95Ms)} and max {fmt(row.maxMs)} ms.
        </p>
        <p>
          Loaded HTTP RTT during download{' '}
          {row.downloadLoadedMs == null
            ? 'unavailable'
            : fmt(row.downloadLoadedMs) + ' ms'}
          . Loaded HTTP RTT during upload{' '}
          {row.uploadLoadedMs == null
            ? 'unavailable'
            : fmt(row.uploadLoadedMs) + ' ms'}
          . Packet loss unavailable.
        </p>
        <p>
          {row.mode} profile · {row.confidence} confidence ·{' '}
          {((row.downloadBytes + row.uploadBytes) / 1048576).toFixed(1)} MiB
          measured payload excluding warm-up.
        </p>
        {row.limitations.length > 0 && (
          <ul>
            {row.limitations.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        )}
      </Card>
      {row.samples.length > 0 && (
        <Card title="Transfer trace">
          <Chart
            rows={row.samples.map((sample) => ({
              name:
                sample.direction[0].toUpperCase() +
                ' ' +
                sample.seconds.toFixed(2) +
                ' s',
              download: sample.direction === 'download' ? sample.mbps : null,
              upload: sample.direction === 'upload' ? sample.mbps : null,
            }))}
          />
          <details>
            <summary>Inspect throughput samples</summary>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Direction</th>
                    <th scope="col">Seconds</th>
                    <th scope="col">Mbps</th>
                  </tr>
                </thead>
                <tbody>
                  {row.samples.map((sample, index) => (
                    <tr key={index}>
                      <td>{sample.direction}</td>
                      <td>{fmt(sample.seconds, 3)}</td>
                      <td>{fmt(sample.mbps)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </Card>
      )}
      <Card title="Analyze or export">
        <p>
          ZQI and PDF generation send this measurement to the intelligence API.
          Cloud sync saves a copy under the signed-in account.
        </p>
        <div className="action-row">
          <button
            className="secondary"
            disabled={pending}
            onClick={() =>
              run(async () =>
                setScore(
                  (await (await intelligence('diagnostics', result)).json())
                    .quality,
                ),
              )
            }
          >
            Calculate ZQI
          </button>
          <button
            className="secondary"
            onClick={() =>
              downloadFile(
                JSON.stringify(result, null, 2),
                'zyphrate-result.json',
                'application/json',
              )
            }
          >
            Export JSON
          </button>
          <button
            className="secondary"
            disabled={pending}
            onClick={() => run(() => makePDF([result]))}
          >
            Generate PDF
          </button>
          <button
            className="secondary"
            disabled={pending}
            onClick={() =>
              run(async () => {
                await privateApi('results', {
                  method: 'POST',
                  body: JSON.stringify(result),
                });
                setMessage('Saved to your account.');
              })
            }
          >
            Sync to account
          </button>
        </div>
        {score && (
          <p>
            ZQI {score.score}/100 · {score.classification} ·{' '}
            {score.completeness}% measurement completeness · {score.version}
          </p>
        )}
        {message && <p role="status">{message}</p>}
      </Card>
      <ShareControls result={row} />
    </>
  );
}
