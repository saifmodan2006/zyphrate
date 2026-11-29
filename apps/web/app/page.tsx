import Link from 'next/link';
import {
  ArrowRight,
  ChartNoAxesCombined,
  Gauge,
  Radar,
  ShieldCheck,
} from 'lucide-react';
import { SpeedTest } from '../components/speed-test';
export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <div className="eyebrow">
            <span /> INTERNET PERFORMANCE PLATFORM
          </div>
          <h1>
            Your Internet.
            <br />
            <em>Understood.</em>
          </h1>
          <p>
            Measure your internet speed, discover connection problems, and
            understand your network with intelligent diagnostics.
          </p>
          <div className="hero-actions">
            <a className="primary" href="#speed-test">
              <Gauge size={17} /> Start Speed Test
            </a>
            <Link className="secondary" href="/tools">
              Explore Network Tools <ArrowRight size={16} />
            </Link>
          </div>
        </div>
        <div className="signal-art" aria-hidden="true">
          <svg viewBox="0 0 460 240">
            <defs>
              <pattern
                id="hero-grid"
                width="24"
                height="24"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M24 0H0V24"
                  fill="none"
                  stroke="#6484b2"
                  strokeOpacity=".17"
                />
              </pattern>
              <radialGradient id="grid-fade">
                <stop stopColor="white" />
                <stop offset="1" stopColor="black" />
              </radialGradient>
              <mask id="hero-mask">
                <ellipse
                  cx="262"
                  cy="112"
                  rx="239"
                  ry="128"
                  fill="url(#grid-fade)"
                />
              </mask>
              <linearGradient id="signal-color">
                <stop stopColor="#00d9e8" stopOpacity=".09" />
                <stop offset=".52" stopColor="#39c9ec" />
                <stop offset="1" stopColor="#8775ff" stopOpacity=".4" />
              </linearGradient>
            </defs>
            <rect
              width="460"
              height="240"
              fill="url(#hero-grid)"
              mask="url(#hero-mask)"
            />
            {[
              { y: 72, d: 'M0 72H102L133 43H221L267 87H343L369 62H460' },
              {
                y: 130,
                d: 'M0 130H88L120 130L164 176H207L242 140H290L337 107H460',
              },
              {
                y: 194,
                d: 'M0 194H116L153 194L196 222H264L319 160H387L416 180H460',
              },
            ].map((line, index) => (
              <path
                key={line.y}
                d={line.d}
                fill="none"
                stroke="url(#signal-color)"
                strokeWidth={[1.5, 2, 1][index]}
              />
            ))}
            <path
              d="M0 108H143l38 0 26-33 31 62 34-56 18 27H460"
              fill="none"
              stroke="url(#signal-color)"
              strokeWidth="1"
              strokeOpacity=".55"
            />
            {[
              [133, 43],
              [267, 87],
              [164, 176],
              [242, 140],
              [337, 107],
              [319, 160],
              [387, 160],
            ].map(([x, y], index) => (
              <g key={x}>
                <circle
                  cx={x}
                  cy={y}
                  r="8"
                  fill={index % 2 ? '#635bff' : '#00d9e8'}
                  opacity=".16"
                />
                <circle
                  cx={x}
                  cy={y}
                  r="3"
                  fill={index % 2 ? '#9a8aff' : '#48e5ed'}
                />
              </g>
            ))}
          </svg>
        </div>
      </section>
      <SpeedTest />
      <section className="feature-section" aria-labelledby="features">
        <div className="section-title">
          <div>
            <h2 id="features">Network Intelligence</h2>
            <p>Put your connection measurements to work.</p>
          </div>
          <Link href="/tools">
            Explore tools <ArrowRight size={15} />
          </Link>
        </div>
        <div className="feature-grid">
          <Link className="panel feature" href="/detective">
            <span className="panel-icon violet">
              <Radar size={20} />
            </span>
            <strong>Connection Detective</strong>
            <p>
              Find possible causes of slowdowns and latency spikes with evidence
              from your results.
            </p>
            <ArrowRight size={16} />
          </Link>
          <Link className="panel feature" href="/analytics">
            <span className="panel-icon cyan">
              <ChartNoAxesCombined size={20} />
            </span>
            <strong>Performance Analytics</strong>
            <p>
              Track download, upload and latency over time with your saved
              measurements.
            </p>
            <ArrowRight size={16} />
          </Link>
          <Link className="panel feature" href="/privacy">
            <span className="panel-icon green">
              <ShieldCheck size={20} />
            </span>
            <strong>Privacy Diagnostics</strong>
            <p>
              Review connection signals and understand what your browser can
              observe.
            </p>
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>
      <section className="feature-section faq">
        <div className="section-title">
          <div>
            <h2>Understanding your results</h2>
            <p>What each measurement says about your connection.</p>
          </div>
          <Link href="/learn/download-speed">
            Explore measurement guides <ArrowRight size={15} />
          </Link>
        </div>
        <div className="panel">
          {[
            [
              'What do download and upload speed measure?',
              'Download tracks the rate your device receives bytes from the test server. Upload uses bytes acknowledged by that server. Both are reported in megabits per second.',
            ],
            [
              'What is loaded latency?',
              'Loaded latency is the HTTP round-trip time while a transfer is active. An increase over idle latency can be a sign of queueing on the path.',
            ],
            [
              'Why is packet loss unavailable?',
              'Browser HTTP requests cannot distinguish packet loss from retransmission and other transport behavior. This browser test has no controlled packet-loss protocol.',
            ],
            [
              'Where are my measurements stored?',
              'The guest workflow saves completed tests in local browser storage. Sending a result for analysis or syncing cloud history requires a separate action.',
            ],
          ].map(([title, body]) => (
            <details key={title}>
              <summary>{title}</summary>
              <p>{body}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
