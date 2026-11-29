'use client';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CircleHelp,
  Gauge,
  Globe,
  Radio,
  Server as ServerIcon,
  ShieldCheck,
  Waves,
  Wifi,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  MiB,
  modes,
  type Mode,
  type Phase,
  type Result,
} from '@zyphrate/speedtest-sdk';
import { hostedPreview, servers } from '../lib/config';
import { saveResult } from '../lib/history';

const nodes = servers();
const modeNames = {
  quick: 'Quick',
  standard: 'Standard',
  expert: 'Expert',
  saver: 'Data Saver',
};
const ticks = Array.from({ length: 91 }, (_, i) => {
  const theta = ((135 + i * 3) * Math.PI) / 180;
  const inner = i % 15 === 0 ? 123 : 130;
  return {
    x1: (180 + Math.cos(theta) * inner).toFixed(3),
    y1: (154 + Math.sin(theta) * inner).toFixed(3),
    x2: (180 + Math.cos(theta) * 139).toFixed(3),
    y2: (154 + Math.sin(theta) * 139).toFixed(3),
  };
});
const axis = ['0', '10', '50', '100', '250', '500', '1K'];
function gaugePosition(mbps: number) {
  const steps = [0, 10, 50, 100, 250, 500, 1000];
  const i = steps.findIndex((step) => step > mbps);
  return i < 1
    ? mbps > 0
      ? 1
      : 0
    : (i - 1 + (mbps - steps[i - 1]) / (steps[i] - steps[i - 1])) / 6;
}
function Dial({ speed, phase }: { speed: number; phase: Phase }) {
  const position = gaugePosition(speed);
  const endAngle = ((135 + position * 270) * Math.PI) / 180;
  const completed = phase === 'Completed';
  return (
    <div className="dial">
      <svg viewBox="0 0 360 283" aria-hidden="true">
        <defs>
          <linearGradient id="dial-gradient">
            <stop stopColor="var(--cyan)" />
            <stop offset="1" stopColor="var(--violet)" />
          </linearGradient>
          <linearGradient id="track-gradient">
            <stop stopColor="var(--dial-tick)" />
            <stop offset=".48" stopColor="var(--line)" />
            <stop offset="1" stopColor="var(--dial-tick)" />
          </linearGradient>
        </defs>
        <path
          d="M 99.4 234.6 A 114 114 0 1 1 260.6 234.6"
          fill="none"
          stroke="var(--line)"
          strokeWidth="14"
          strokeOpacity=".35"
        />
        <path
          d="M 99.4 234.6 A 114 114 0 1 1 260.6 234.6"
          fill="none"
          stroke="url(#track-gradient)"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {position > 0 && (
          <path
            d={`M 99.4 234.6 A 114 114 0 ${position > 2 / 3 ? 1 : 0} 1 ${(180 + Math.cos(endAngle) * 114).toFixed(3)} ${(154 + Math.sin(endAngle) * 114).toFixed(3)}`}
            fill="none"
            stroke="url(#dial-gradient)"
            strokeWidth="5"
            strokeLinecap="round"
          />
        )}
        {ticks.map((tick, index) => (
          <line
            key={index}
            {...tick}
            stroke={index < position * 90 ? 'var(--cyan)' : 'var(--dial-tick)'}
            strokeWidth={index % 15 === 0 ? 2 : 1}
          />
        ))}
        {axis.map((value, index) => {
          const angle = ((135 + 45 * index) * Math.PI) / 180;
          return (
            <text
              key={value}
              x={(180 + Math.cos(angle) * 155).toFixed(3)}
              y={(158 + Math.sin(angle) * 150).toFixed(3)}
              textAnchor="middle"
            >
              {value}
            </text>
          );
        })}
        <circle
          cx={(180 + Math.cos(endAngle) * 114).toFixed(3)}
          cy={(154 + Math.sin(endAngle) * 114).toFixed(3)}
          r="5"
          fill="var(--cyan)"
          className="dial-point"
        />
      </svg>
      <div className="dial-value">
        <span>
          {speed ? (speed >= 100 ? speed.toFixed(0) : speed.toFixed(1)) : '—'}
        </span>
        <small>Mbps</small>
        <div>
          {completed
            ? 'Download result'
            : phase === 'Idle'
              ? 'Ready to measure'
              : phase}
        </div>
      </div>
    </div>
  );
}
export function SpeedTest() {
  const [mode, setMode] = useState<Mode>(hostedPreview ? 'saver' : 'standard');
  const [node, setNode] = useState('auto');
  const [saverMiB, setSaver] = useState(8);
  const [state, setState] = useState({
    phase: 'Idle' as Phase,
    percent: 0,
    mbps: 0,
  });
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [stored, setStored] = useState(false);
  const worker = useRef<Worker | null>(null);
  const expert = useRef<HTMLDialogElement>(null);
  const budget = mode === 'saver' ? saverMiB : modes[mode].budget / MiB;
  const running = !['Idle', 'Completed', 'Cancelled', 'Failed'].includes(
    state.phase,
  );
  useEffect(() => {
    function hidden() {
      if (document.hidden && worker.current) {
        worker.current.postMessage({ cancel: true });
        setNotice('The test was cancelled when this tab became hidden.');
      }
    }
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      worker.current?.terminate();
    };
  }, []);
  function start() {
    if (worker.current) return;
    setError('');
    setNotice('');
    setResult(undefined);
    setStored(false);
    if (!navigator.onLine || !nodes.length) {
      setError(
        !navigator.onLine
          ? 'Connect to the internet before starting a test.'
          : 'The measurement server registry is invalid.',
      );
      return;
    }
    setState({ phase: 'Preparing', percent: 2, mbps: 0 });
    function finish(instance?: Worker) {
      instance?.terminate();
      if (instance === worker.current) worker.current = null;
    }
    try {
      const instance = new Worker(
        new URL('../lib/measurement.worker.ts', import.meta.url),
      );
      worker.current = instance;
      instance.onerror = () => {
        finish(instance);
        setState({ phase: 'Failed', percent: 0, mbps: 0 });
        setError(
          'The measurement worker could not run. Check your browser and retry.',
        );
      };
      instance.onmessage = ({ data }) => {
        if (data.progress) {
          if (data.progress.phase !== 'Completed') setState(data.progress);
          return;
        }
        finish(instance);
        if (data.result) {
          setResult(data.result);
          setState({
            phase: 'Completed',
            percent: 100,
            mbps: data.result.downloadMbps,
          });
          saveResult(data.result)
            .then(() => setStored(true))
            .catch(() =>
              setNotice(
                'This result is visible here but could not be saved to browser storage.',
              ),
            );
        } else {
          const cancelled = data.error === 'Cancelled';
          setState({
            phase: cancelled ? 'Cancelled' : 'Failed',
            percent: 0,
            mbps: 0,
          });
          if (!cancelled) setError(data.error || 'The measurement failed.');
        }
      };
      instance.postMessage({ mode, serverId: node, servers: nodes, saverMiB });
    } catch {
      setState({ phase: 'Failed', percent: 0, mbps: 0 });
      setError('This browser cannot start a measurement worker.');
    }
  }
  const metrics = [
    {
      label: 'Download',
      unit: 'Mbps',
      value: result?.downloadMbps,
      icon: ArrowDown,
      color: 'cyan',
    },
    {
      label: 'Upload',
      unit: 'Mbps',
      value: result?.uploadMbps,
      icon: ArrowUp,
      color: 'violet',
    },
    {
      label: 'Idle Latency',
      unit: 'ms',
      value: result?.idleMs,
      icon: Activity,
      color: 'blue',
    },
    {
      label: 'Jitter',
      unit: 'ms',
      value: result?.jitterMs,
      icon: Waves,
      color: 'amber',
    },
  ];
  return (
    <div id="speed-test" className="speed-grid">
      <section className="panel measurement" aria-labelledby="test-heading">
        <div className="panel-heading">
          <div className="panel-icon cyan">
            <Gauge size={20} />
          </div>
          <div>
            <h2 id="test-heading">Speed Test</h2>
            <p>Real-time connection measurement</p>
          </div>
          <span className="measurement-status">
            <span className={'status-dot' + (running ? ' running' : '')} />
            {running
              ? 'Testing'
              : state.phase === 'Idle'
                ? 'Ready'
                : state.phase}
          </span>
        </div>
        <div className="dial-area">
          <Dial speed={state.mbps} phase={state.phase} />
          <div className="dial-control">
            {running ? (
              <button
                className="primary"
                onClick={() => worker.current?.postMessage({ cancel: true })}
              >
                Cancel Test
              </button>
            ) : (
              <button
                className="primary"
                onClick={() =>
                  mode === 'expert' ? expert.current?.showModal() : start()
                }
              >
                <Zap size={16} fill="currentColor" />
                {state.phase === 'Idle'
                  ? 'Start Test'
                  : state.phase === 'Completed'
                    ? 'Test Again'
                    : 'Retry Test'}
              </button>
            )}
            <span aria-live="polite">
              {running
                ? Math.floor(state.percent) + '% · ' + state.phase
                : 'No account required'}
            </span>
          </div>
        </div>
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
        <div className="metric-grid">
          {metrics.map(({ label, value, unit, icon: Icon, color }) => (
            <div className="metric" key={label}>
              <span className={color}>
                <Icon size={15} />
                {label}
              </span>
              <strong>
                {value == null ? '—' : value.toFixed(1)} <small>{unit}</small>
              </strong>
            </div>
          ))}
        </div>
        <div className="test-footer">
          <span>
            <Radio size={14} /> HTTP round-trip latency
          </span>
          <span>
            {stored && result ? (
              <Link href={'/results/' + result.id}>
                View full result <ArrowRight size={14} />
              </Link>
            ) : (
              'Packet loss: Not available'
            )}
          </span>
        </div>
        {result && (
          <div className="notice">
            <strong>
              {result.confidence === 'limited'
                ? 'Limited confidence'
                : 'Standard confidence'}
            </strong>{' '}
            · Loaded HTTP latency:{' '}
            {result.downloadLoadedMs?.toFixed(1) ?? 'unavailable'} /{' '}
            {result.uploadLoadedMs?.toFixed(1) ?? 'unavailable'} ms (download /
            upload). {result.limitations.join(' ')}
          </div>
        )}
      </section>
      <div className="test-rail">
        <section className="panel settings-panel">
          <div className="panel-heading">
            <div className="panel-icon violet">
              <ServerIcon size={19} />
            </div>
            <div>
              <h2>Test Configuration</h2>
              <p>Customize your measurement</p>
            </div>
          </div>
          <label htmlFor="server">Measurement server</label>
          <select
            id="server"
            disabled={running}
            value={node}
            onChange={(event) => setNode(event.target.value)}
          >
            <option value="auto">Automatic selection</option>
            {nodes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          <label htmlFor="test-mode">Test mode</label>
          <select
            id="test-mode"
            disabled={running}
            value={mode}
            onChange={(event) => setMode(event.target.value as Mode)}
          >
            {Object.entries(modeNames)
              .filter(([value]) => !hostedPreview || value === 'saver')
              .map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
          </select>
          {mode === 'saver' && (
            <>
              <label htmlFor="budget">Payload budget (MiB)</label>
              <input
                id="budget"
                type="number"
                min={2}
                max={hostedPreview ? 8 : 32}
                value={saverMiB}
                disabled={running}
                onChange={(event) =>
                  setSaver(
                    Math.min(
                      hostedPreview ? 8 : 32,
                      Math.max(2, Number(event.target.value)),
                    ),
                  )
                }
              />
            </>
          )}
          <div className="rail-hint">
            <CircleHelp size={16} />
            <span>
              Up to <strong>{budget} MiB</strong> of test payload.{' '}
              {mode === 'saver'
                ? 'Short transfers can reduce confidence.'
                : 'Actual network usage includes protocol overhead.'}
            </span>
          </div>
        </section>
        <section className="panel connection-panel">
          <div className="panel-heading">
            <div className="panel-icon cyan">
              <Wifi size={20} />
            </div>
            <div>
              <h2>Connection Path</h2>
              <p>What this test measures</p>
            </div>
          </div>
          <div
            className="path-visual"
            aria-label="Your device connects to a measurement node"
          >
            <div>
              <span>
                <Wifi size={19} />
              </span>
              Your device
            </div>
            <i />
            <div>
              <span>
                <Globe size={19} />
              </span>
              Test server
            </div>
          </div>
          <div className="connection-tip">
            <ShieldCheck size={16} />
            <span>
              Results stay in this browser unless you choose to sync them.
            </span>
          </div>
        </section>
      </div>
      <dialog className="palette expert" ref={expert}>
        <h2>Run an Expert test?</h2>
        <p>
          This profile uses up to {modes.expert.budget / MiB} MiB of test
          payload.
        </p>
        <div className="action-row">
          <button className="secondary" onClick={() => expert.current?.close()}>
            Cancel
          </button>
          <button
            className="primary"
            onClick={() => {
              expert.current?.close();
              start();
            }}
          >
            Confirm and start
          </button>
        </div>
      </dialog>
    </div>
  );
}
