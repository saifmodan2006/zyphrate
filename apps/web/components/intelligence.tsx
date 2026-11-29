'use client';
import Link from 'next/link';
import { useState } from 'react';
import {
  Card,
  Empty,
  Findings,
  fmt,
  HistoryPicker,
  useHistory,
  type Diagnosis,
} from './data';
import { intelligence } from '../lib/config';

type Forecast = {
  status: string;
  detail: string;
  dateUtc?: string;
  metrics?: Record<
    string,
    {
      value: number;
      low: number;
      high: number;
      model: string;
      backtestMAE: Record<string, number>;
      backtestDays: number;
    }
  >;
};
type Anomaly = {
  detail: string;
  alerts: { id: string; timestamp: string; decision: number }[];
};
type Audit = {
  count: number;
  median: { download: number; upload: number };
  downloadPercent: number;
  uploadPercent: number;
  hoursUtc: { hour: number; download: number; upload: number; count: number }[];
};
type Answer = {
  answer: string;
  resultId: string;
  findings: Diagnosis['findings'];
};
type View =
  | 'detective'
  | 'gaming'
  | 'streaming'
  | 'video-call'
  | 'compare'
  | 'forecast'
  | 'isp-audit'
  | 'copilot';
const format = {
  downloadMbps: 'Download (Mbps)',
  idleMs: 'Idle HTTP RTT (ms)',
} as Record<string, string>;

export function IntelligenceView({ view }: { view: View }) {
  const { rows, error } = useHistory();
  const [id, setId] = useState('');
  const [other, setOther] = useState('');
  const [down, setDown] = useState('100');
  const [up, setUp] = useState('20');
  const [question, setQuestion] = useState('slow');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [diagnosis, setDiagnosis] = useState<Diagnosis>();
  const [prediction, setPrediction] = useState<Forecast>();
  const [anomaly, setAnomaly] = useState<Anomaly>();
  const [audit, setAudit] = useState<Audit>();
  const [answer, setAnswer] = useState<Answer>();
  if (error)
    return (
      <p role="alert" className="notice error">
        {error}
      </p>
    );
  if (!rows) return <p role="status">Reading saved results…</p>;
  if (!rows.length) return <Empty />;
  const baseline = rows.find((row) => row.id === id) ?? rows[0];
  const reference = rows.find((row) => row.id === other) ?? rows[1] ?? rows[0];
  const cohort = rows.slice(0, 366);
  async function run(action: () => Promise<void>) {
    setMessage('');
    setPending(true);
    try {
      await action();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setPending(false);
    }
  }
  if (view === 'compare') {
    const metrics = [
      ['Download (Mbps)', 'downloadMbps'],
      ['Upload (Mbps)', 'uploadMbps'],
      ['Idle HTTP RTT (ms)', 'idleMs'],
      ['Jitter (ms)', 'jitterMs'],
      ['Loaded download (ms)', 'downloadLoadedMs'],
      ['Loaded upload (ms)', 'uploadLoadedMs'],
    ] as const;
    return (
      <Card title="Saved results side by side">
        {rows.length < 2 ? (
          <p>Save at least two speed tests to compare connection conditions.</p>
        ) : (
          <>
            <div className="data-controls">
              <HistoryPicker
                rows={rows}
                value={baseline.id}
                select={setId}
                label="Before"
              />
              <HistoryPicker
                rows={rows}
                value={reference.id}
                select={setOther}
                label="After"
              />
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {['Metric', 'Before', 'After', 'Change', 'Change (%)'].map(
                      (item) => (
                        <th scope="col" key={item}>
                          {item}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {metrics.map(([label, key]) => {
                    const before = baseline[key],
                      after = reference[key];
                    const delta =
                      before == null || after == null ? null : after - before;
                    return (
                      <tr key={key}>
                        <th scope="row">{label}</th>
                        <td>{fmt(before)}</td>
                        <td>{fmt(after)}</td>
                        <td>{fmt(delta)}</td>
                        <td>
                          {before && delta != null
                            ? fmt((delta / before) * 100) + '%'
                            : 'Unavailable'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p>
              Before: {baseline.server}, {baseline.confidence} confidence.
              After: {reference.server}, {reference.confidence} confidence.
            </p>
          </>
        )}
      </Card>
    );
  }
  if (view === 'forecast')
    return (
      <>
        <Card title="Daily forecast and anomalies">
          <p>
            Run a rolling backtest against up to 366 selected local tests. Both
            actions send these measurements to the intelligence API.
          </p>
          <div className="action-row">
            <button
              className="secondary"
              disabled={pending}
              onClick={() =>
                run(async () =>
                  setPrediction(
                    await (
                      await intelligence('forecast', { results: cohort })
                    ).json(),
                  ),
                )
              }
            >
              Evaluate forecast
            </button>
            <button
              className="secondary"
              disabled={pending}
              onClick={() =>
                run(async () =>
                  setAnomaly(
                    await (
                      await intelligence('anomalies', { results: cohort })
                    ).json(),
                  ),
                )
              }
            >
              Evaluate anomalies
            </button>
          </div>
        </Card>
        {prediction && (
          <Card
            title={
              prediction.dateUtc
                ? 'Forecast for ' + prediction.dateUtc + ' UTC'
                : 'Forecast eligibility'
            }
          >
            <p>{prediction.detail}</p>
            {prediction.metrics && (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      {[
                        'Metric',
                        'Forecast',
                        'Range',
                        'Model',
                        'Test days',
                        'Backtest MAE',
                      ].map((item) => (
                        <th scope="col" key={item}>
                          {item}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(prediction.metrics).map(([key, item]) => (
                      <tr key={key}>
                        <th scope="row">{format[key]}</th>
                        <td>{fmt(item.value)}</td>
                        <td>
                          {fmt(item.low)}–{fmt(item.high)}
                        </td>
                        <td>{item.model}</td>
                        <td>{item.backtestDays}</td>
                        <td>
                          {Object.entries(item.backtestMAE)
                            .map(([name, value]) => name + ' ' + fmt(value))
                            .join(', ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}
        {anomaly && (
          <Card title="Anomaly evaluation">
            <p>{anomaly.detail}</p>
            {anomaly.alerts.length > 0 && (
              <ul>
                {anomaly.alerts.map((item) => (
                  <li key={item.id}>
                    <Link href={'/results/' + item.id}>
                      {new Date(item.timestamp).toLocaleString()}
                    </Link>{' '}
                    · decision score {fmt(item.decision, 3)}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        {message && (
          <p role="alert" className="notice error">
            {message}
          </p>
        )}
      </>
    );
  if (view === 'isp-audit')
    return (
      <>
        <Card title="Advertised service plan">
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault();
              void run(async () =>
                setAudit(
                  await (
                    await intelligence('isp-audit', {
                      results: cohort,
                      downloadPlan: Number(down),
                      uploadPlan: Number(up),
                    })
                  ).json(),
                ),
              );
            }}
          >
            <label>
              Advertised download (Mbps)
              <input
                type="number"
                min="0.1"
                max="100000"
                step="0.1"
                value={down}
                onChange={(event) => {
                  setDown(event.target.value);
                  setAudit(undefined);
                }}
                required
              />
            </label>
            <label>
              Advertised upload (Mbps)
              <input
                type="number"
                min="0.1"
                max="100000"
                step="0.1"
                value={up}
                onChange={(event) => {
                  setUp(event.target.value);
                  setAudit(undefined);
                }}
                required
              />
            </label>
            <p>
              Calculate with up to 366 local measurements. A separate action
              sends them to the intelligence API.
            </p>
            <button className="primary" disabled={pending}>
              Calculate plan comparison
            </button>
          </form>
        </Card>
        {audit && (
          <Card title={`Plan comparison · ${audit.count} results`}>
            <p>
              Median download {fmt(audit.median.download)} Mbps (
              {fmt(audit.downloadPercent)}% of plan). Median upload{' '}
              {fmt(audit.median.upload)} Mbps ({fmt(audit.uploadPercent)}% of
              plan).
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {[
                      'Hour (UTC)',
                      'Tests',
                      'Mean down (Mbps)',
                      'Mean up (Mbps)',
                    ].map((item) => (
                      <th key={item} scope="col">
                        {item}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {audit.hoursUtc.map((item) => (
                    <tr key={item.hour}>
                      <td>{item.hour}:00</td>
                      <td>{item.count}</td>
                      <td>{fmt(item.download)}</td>
                      <td>{fmt(item.upload)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
        {message && <p role="alert">{message}</p>}
      </>
    );
  const ratings = diagnosis?.activities.filter((item) =>
    view === 'gaming'
      ? item.name.toLowerCase().includes('gaming')
      : view === 'streaming'
        ? item.name.includes('streaming')
        : view === 'video-call'
          ? item.name === 'Video calls'
          : false,
  );
  return (
    <>
      <Card title="Choose a measurement">
        <div className="data-controls">
          <HistoryPicker
            rows={rows}
            value={baseline.id}
            select={(value) => {
              setId(value);
              setDiagnosis(undefined);
              setAnswer(undefined);
            }}
          />
          {view === 'copilot' && (
            <label>
              Question
              <select
                value={question}
                onChange={(event) => {
                  setQuestion(event.target.value);
                  setAnswer(undefined);
                }}
              >
                <option value="slow">Why is my internet slow?</option>
                <option value="latency">What explains my latency?</option>
                <option value="gaming">
                  Can I use this connection for gaming?
                </option>
              </select>
            </label>
          )}
          <button
            className="primary"
            disabled={pending}
            onClick={() =>
              run(async () => {
                if (view === 'copilot')
                  setAnswer(
                    await (
                      await intelligence('copilot/chat', {
                        measurement: baseline,
                        question,
                      })
                    ).json(),
                  );
                else
                  setDiagnosis(
                    await (await intelligence('diagnostics', baseline)).json(),
                  );
              })
            }
          >
            {pending
              ? 'Analyzing…'
              : view === 'copilot'
                ? 'Ask Copilot'
                : 'Analyze result'}
          </button>
        </div>
        <p>This sends the selected measurement to the intelligence API.</p>
        {message && (
          <p className="notice error" role="alert">
            {message}
          </p>
        )}
      </Card>
      {diagnosis && view === 'detective' && (
        <>
          <Card title="Connection path">
            <div className="path-stages">
              {diagnosis.stages.map((stage) => (
                <div key={stage.name}>
                  <strong>{stage.name}</strong>
                  <span>{stage.status}</span>
                </div>
              ))}
            </div>
            <p>
              ZQI {diagnosis.quality.score}/100 ·{' '}
              {diagnosis.quality.classification} ·{' '}
              {diagnosis.quality.completeness}% measurement completeness
            </p>
          </Card>
          <Card title="Findings">
            <Findings findings={diagnosis.findings} />
          </Card>
        </>
      )}
      {ratings && ratings.length > 0 && (
        <Card title="Activity suitability">
          <p>
            Results use Zyphrate’s planning targets for the selected test path.
            They can differ from performance at a gaming or video service.
          </p>
          <ul>
            {ratings.map((item) => (
              <li key={item.name}>
                <strong>
                  {item.name} · {item.score}/100
                </strong>{' '}
                — {item.criteria.join(', ')}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {answer && (
        <Card title="Copilot assessment">
          <p>{answer.answer}</p>
          <p>
            <Link href={'/results/' + answer.resultId}>
              Open source measurement
            </Link>
          </p>
          <Findings findings={answer.findings} />
        </Card>
      )}
    </>
  );
}
