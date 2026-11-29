'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  auth,
  clearPasswordRecovery,
  isPasswordRecovery,
  privateApi,
} from '../lib/account';
import { intelligence } from '../lib/config';
import { Card, fmt } from './data';

type CloudRow = {
  id: string;
  timestamp: string;
  server: string;
  downloadMbps: number;
  uploadMbps: number;
};
export function Account({ register }: { register: boolean }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signedIn, setSignedIn] = useState<string | null>(null);
  const [requestingReset, setRequestingReset] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [rows, setRows] = useState<CloudRow[]>();
  const [offset, setOffset] = useState(0);
  const [removing, setRemoving] = useState('');
  useEffect(() => {
    if (!auth) return;
    const sub = auth.auth.onAuthStateChange((_event, session) => {
      setSignedIn(session?.user.email ?? null);
      setRecovering(isPasswordRecovery(session?.user.id));
      if (!session) setRows(undefined);
    });
    return () => sub.data.subscription.unsubscribe();
  }, []);
  async function perform(action: () => Promise<void>) {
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
  async function read(start: number) {
    const value = await (await privateApi('results?offset=' + start)).json();
    setRows(value.results);
    setOffset(start);
  }
  if (!auth)
    return (
      <Card title="Account setup">
        <p>
          Guest tests and history work without an account. An operator can
          enable accounts with a Supabase project and the database migrations.
        </p>
        <p>
          <Link href="/docs">Read the self-hosting requirements</Link>
        </p>
      </Card>
    );
  const client = auth;
  return (
    <>
      <Card
        title={
          recovering
            ? 'Choose a new password'
            : signedIn
              ? 'Account'
              : requestingReset
                ? 'Reset your password'
                : register
                  ? 'Create your account'
                  : 'Sign in to Zyphrate'
        }
      >
        {recovering ? (
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault();
              void perform(async () => {
                const { error } = await client.auth.updateUser({ password });
                if (error) throw error;
                clearPasswordRecovery();
                setRecovering(false);
                setPassword('');
                setMessage('Your password was updated.');
              });
            }}
          >
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <button className="primary" disabled={pending}>
              Update password
            </button>
          </form>
        ) : signedIn ? (
          <>
            <p>Signed in as {signedIn}.</p>
            <div className="action-row">
              <button
                className="secondary"
                disabled={pending}
                onClick={() => perform(() => read(0))}
              >
                Load cloud history
              </button>
              <button
                className="secondary"
                disabled={pending}
                onClick={() =>
                  perform(async () => {
                    const { error } = await client.auth.signOut();
                    if (error) throw error;
                    setRows(undefined);
                  })
                }
              >
                Sign out
              </button>
            </div>
          </>
        ) : (
          <>
            <form
              className="form-grid"
              onSubmit={(event) => {
                event.preventDefault();
                void perform(async () => {
                  if (requestingReset) {
                    const { error } = await client.auth.resetPasswordForEmail(
                      email,
                      { redirectTo: location.origin + '/login' },
                    );
                    if (error) throw error;
                    setMessage(
                      'If an account exists for this email, you’ll receive a password reset link.',
                    );
                    return;
                  }
                  const { data, error } = register
                    ? await client.auth.signUp({
                        email,
                        password,
                        options: {
                          emailRedirectTo: location.origin + '/login',
                        },
                      })
                    : await client.auth.signInWithPassword({ email, password });
                  if (error) throw error;
                  setMessage(
                    data.session
                      ? 'Signed in.'
                      : 'Check your inbox for a confirmation link.',
                  );
                });
              }}
            >
              <label>
                Email
                <input
                  autoComplete="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </label>
              {!requestingReset && (
                <label>
                  Password
                  <input
                    type="password"
                    autoComplete={register ? 'new-password' : 'current-password'}
                    minLength={register ? 8 : 1}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                </label>
              )}
              <button className="primary" disabled={pending}>
                {requestingReset
                  ? 'Send reset link'
                  : register
                    ? 'Create account'
                    : 'Sign in'}
              </button>
            </form>
            <div className="action-row">
              {!requestingReset && (
                <Link href={register ? '/login' : '/register'}>
                  {register ? 'Sign in instead' : 'Create an account'}
                </Link>
              )}
              {!register && (
                <button
                  className="secondary"
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setRequestingReset(!requestingReset);
                    setPassword('');
                    setMessage('');
                  }}
                >
                  {requestingReset ? 'Back to sign in' : 'Forgot password?'}
                </button>
              )}
            </div>
          </>
        )}
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
      </Card>
      {rows && (
        <Card title="Cloud history">
          {rows.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {[
                      'Date',
                      'Server',
                      'Down (Mbps)',
                      'Up (Mbps)',
                      'Actions',
                    ].map((item) => (
                      <th key={item} scope="col">
                        {item}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td>{new Date(row.timestamp).toLocaleString()}</td>
                      <td>{row.server}</td>
                      <td>{fmt(row.downloadMbps)}</td>
                      <td>{fmt(row.uploadMbps)}</td>
                      <td>
                        {removing === row.id ? (
                          <>
                            <button
                              className="secondary"
                              disabled={pending}
                              onClick={() =>
                                perform(async () => {
                                  await privateApi('results/' + row.id, {
                                    method: 'DELETE',
                                  });
                                  setRemoving('');
                                  await read(offset);
                                })
                              }
                            >
                              Confirm delete
                            </button>{' '}
                            <button
                              className="secondary"
                              onClick={() => setRemoving('')}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            className="secondary"
                            onClick={() => setRemoving(row.id)}
                          >
                            Delete cloud result
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>
              No results on this page. Use the sync control on a locally saved
              test to add a result.
            </p>
          )}
          <div className="action-row">
            {offset > 0 && (
              <button
                className="secondary"
                onClick={() => perform(() => read(Math.max(0, offset - 30)))}
                disabled={pending}
              >
                Previous page
              </button>
            )}
            {rows.length === 30 && (
              <button
                className="secondary"
                onClick={() => perform(() => read(offset + 30))}
                disabled={pending}
              >
                Next page
              </button>
            )}
          </div>
        </Card>
      )}
    </>
  );
}
type Agent = { id: string; name: string; lastSeen?: string };
type Probe = {
  agent: string;
  agentId: string;
  timestamp: string;
  latencyMs: number | null;
  available: boolean;
};
function incidents(samples: Probe[]) {
  const active = new Map<string, Probe>();
  const result: { name: string; start: string; end?: string }[] = [];
  for (const sample of [...samples].reverse()) {
    const outage = active.get(sample.agentId);
    if (!sample.available && !outage) active.set(sample.agentId, sample);
    if (sample.available && outage) {
      active.delete(sample.agentId);
      result.push({
        name: sample.agent,
        start: outage.timestamp,
        end: sample.timestamp,
      });
    }
  }
  for (const outage of active.values())
    result.push({ name: outage.agent, start: outage.timestamp });
  return result.reverse();
}
export function Devices({ view }: { view: 'devices' | 'nodes' | 'alerts' }) {
  const [agents, setAgents] = useState<Agent[]>();
  const [probes, setProbes] = useState<Probe[]>();
  const [name, setName] = useState('');
  const [credential, setCredential] = useState('');
  const [removing, setRemoving] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const read = async () => setAgents(await (await privateApi('agents')).json());
  async function perform(action: () => Promise<void>) {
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
  if (view === 'alerts') {
    const alerts = probes ? incidents(probes) : undefined;
    return (
      <Card title="Device incident timeline">
        <p>
          Groups consecutive failures to a device’s configured endpoint. An
          outage starts on the first failed sample and resolves on the next
          successful sample. The timeline uses the latest 300 cloud samples and
          does not send notifications.
        </p>
        <button
          className="primary"
          disabled={pending}
          onClick={() =>
            perform(async () =>
              setProbes(await (await privateApi('monitoring')).json()),
            )
          }
        >
          Load incident timeline
        </button>
        {alerts &&
          (alerts.length ? (
            <ul>
              {alerts.map((alert, index) => (
                <li key={index}>
                  {alert.name} · {new Date(alert.start).toLocaleString()} ·{' '}
                  {alert.end
                    ? 'Recovered ' + new Date(alert.end).toLocaleString()
                    : 'Unresolved in this sample window'}
                </li>
              ))}
            </ul>
          ) : (
            <p>No incidents in the available samples.</p>
          ))}
        {message && <p role="status">{message}</p>}
      </Card>
    );
  }
  return (
    <>
      <Card
        title={
          view === 'nodes'
            ? 'Connect an always-on node'
            : 'Register a monitoring device'
        }
      >
        <p>
          Register while signed in to create a scoped credential. Pass it to the
          desktop agent or Raspberry Pi container using an environment variable.
          See the <Link href="/downloads">agent instructions</Link>.
        </p>
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault();
            void perform(async () => {
              const result = await (
                await privateApi('agents/register', {
                  method: 'POST',
                  body: JSON.stringify({ name }),
                })
              ).json();
              setCredential(result.token);
              setName('');
              await read();
            });
          }}
        >
          <label>
            Device name
            <input
              value={name}
              maxLength={80}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </label>
          <button className="primary" disabled={pending}>
            Register device
          </button>
        </form>
        {credential && (
          <>
            <p>Copy this credential now. The server stores its hash.</p>
            <pre className="code">{credential}</pre>
            <button className="secondary" onClick={() => setCredential('')}>
              Hide credential
            </button>
          </>
        )}
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
      </Card>
      <Card title="Registered devices">
        <button
          className="secondary"
          disabled={pending}
          onClick={() => perform(read)}
        >
          Load registered devices
        </button>
        {agents &&
          (agents.length ? (
            <ul>
              {agents.map((agent) => (
                <li key={agent.id}>
                  {agent.name} ·{' '}
                  {agent.lastSeen
                    ? new Date(agent.lastSeen).toLocaleString()
                    : 'Awaiting first sample'}{' '}
                  {removing === agent.id ? (
                    <>
                      <button
                        className="secondary"
                        disabled={pending}
                        onClick={() =>
                          perform(async () => {
                            await privateApi('agents/' + agent.id, {
                              method: 'DELETE',
                            });
                            setRemoving('');
                            await read();
                          })
                        }
                      >
                        Revoke and delete samples
                      </button>{' '}
                      <button
                        className="secondary"
                        onClick={() => setRemoving('')}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      className="secondary"
                      onClick={() => setRemoving(agent.id)}
                    >
                      Revoke access
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>No devices registered.</p>
          ))}
      </Card>
    </>
  );
}
type Point = { x: number; y: number; signal: number };
type HeatData = {
  cells: { x: number; y: number; estimate: number }[];
  detail: string;
};
export function Heatmap() {
  const [points, setPoints] = useState<Point[]>([]);
  const [x, setX] = useState('25');
  const [y, setY] = useState('25');
  const [signal, setSignal] = useState('-60');
  const [floor, setFloor] = useState('');
  const [output, setOutput] = useState<HeatData>();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const object = useRef('');
  useEffect(
    () => () => {
      if (object.current) URL.revokeObjectURL(object.current);
    },
    [],
  );
  function color(value: number) {
    return value >= -57 ? '#52daab' : value >= -72 ? '#f8bd5f' : '#e96d83';
  }
  return (
    <>
      <Card title="Locally supplied survey">
        <p>
          Enter signal readings in dBm from a supported device. Only the numeric
          sample positions and signals are sent for interpolation. The floor
          plan stays in memory on this page.
        </p>
        <div className="form-grid">
          <label>
            Floor plan (optional PNG, JPEG or WebP)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (
                  file &&
                  (!['image/png', 'image/jpeg', 'image/webp'].includes(
                    file.type,
                  ) ||
                    file.size > 10 * 1048576)
                ) {
                  setMessage('Choose a PNG, JPEG or WebP file under 10 MiB.');
                  return;
                }
                if (object.current) URL.revokeObjectURL(object.current);
                object.current = file ? URL.createObjectURL(file) : '';
                setFloor(object.current);
                setMessage('');
              }}
            />
          </label>
        </div>
        <div className="heat-grid">
          <svg
            viewBox="0 0 100 100"
            role="img"
            aria-label="Coverage plan with measured points and optional estimated cells"
          >
            {floor && (
              <image
                href={floor}
                width="100"
                height="100"
                preserveAspectRatio="none"
              />
            )}
            {output?.cells.map((cell) => (
              <rect
                key={cell.x + ',' + cell.y}
                x={cell.x - 2}
                y={cell.y - 2}
                width="4"
                height="4"
                opacity=".55"
                fill={color(cell.estimate)}
              />
            ))}
            {points.map((point, index) => (
              <circle
                key={index}
                cx={point.x}
                cy={point.y}
                r="1.6"
                fill={color(point.signal)}
                stroke="var(--surface)"
                strokeWidth=".5"
              >
                <title>{point.signal} dBm</title>
              </circle>
            ))}
          </svg>
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault();
              if (points.length < 500) {
                setPoints([
                  ...points,
                  { x: Number(x), y: Number(y), signal: Number(signal) },
                ]);
                setOutput(undefined);
              }
            }}
          >
            <label>
              X position (%)
              <input
                type="number"
                min="0"
                max="100"
                step="any"
                value={x}
                onChange={(event) => setX(event.target.value)}
                required
              />
            </label>
            <label>
              Y position (%)
              <input
                type="number"
                min="0"
                max="100"
                step="any"
                value={y}
                onChange={(event) => setY(event.target.value)}
                required
              />
            </label>
            <label>
              Signal (dBm)
              <input
                type="number"
                min="-120"
                max="-10"
                step="any"
                value={signal}
                onChange={(event) => setSignal(event.target.value)}
                required
              />
            </label>
            <button
              className="secondary"
              disabled={pending || points.length >= 500}
            >
              Add reading
            </button>
          </form>
        </div>
        <p>
          Green ≥ −57 dBm · Amber −72 to below −57 dBm · Red below −72 dBm. Dots
          are readings. Shaded squares are estimates.
        </p>
        <div className="action-row">
          <button
            className="primary"
            disabled={pending || points.length < 3}
            onClick={async () => {
              setMessage('');
              setPending(true);
              try {
                setOutput(
                  await (await intelligence('wifi-heatmap', { points })).json(),
                );
              } catch (error) {
                setMessage((error as Error).message);
              } finally {
                setPending(false);
              }
            }}
          >
            Estimate coverage
          </button>
          <button
            className="secondary"
            disabled={pending || !points.length}
            onClick={() => {
              setPoints(points.slice(0, -1));
              setOutput(undefined);
            }}
          >
            Remove last reading
          </button>
        </div>
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        {output && <p role="status">{output.detail}</p>}
      </Card>
      {points.length > 0 && (
        <Card title="Recorded samples">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {['X (%)', 'Y (%)', 'Signal (dBm)'].map((label) => (
                    <th scope="col" key={label}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {points.map((point, index) => (
                  <tr key={index}>
                    <td>{point.x}</td>
                    <td>{point.y}</td>
                    <td>{point.signal}</td>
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
