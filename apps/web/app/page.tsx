import Image from 'next/image';
import Link from 'next/link';
import {
  Activity,
  ArrowDown,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Gauge,
  Radar,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';

const steps = [
  ['Measure your connection', 'Run a browser test to record download, upload and HTTP latency.'],
  ['Look into slowdowns', 'Bring a measurement into Connection Detective to see possible causes and what to check.'],
  ['Track how it changes', 'Compare saved tests across rooms, times of day or network changes.'],
];

const questions = [
  ['What does the speed test measure?', 'It measures how quickly your device receives and sends data and how long HTTP requests take between your device and the selected test server.'],
  ['What is loaded latency?', 'Loaded latency is the HTTP round-trip time during a transfer. An increase over idle latency can be a sign that traffic is queueing along the connection.'],
  ['Do I need an account?', 'You can run tests and save history in your browser as a guest. Sign in if you want to sync selected results to your account.'],
  ['Can a browser test measure packet loss?', 'Browser HTTP requests cannot distinguish packet loss from retransmission and other transport behavior. Zyphrate’s browser test leaves packet loss unavailable.'],
];

function TestLink() {
  return (
    <Link className="landing-button" href="/speed-test">
      Start speed test <ArrowUpRight size={19} aria-hidden="true" />
    </Link>
  );
}

export default function Home() {
  return (
    <div className="landing">
      <a className="skip-link" href="#landing-main">Skip to content</a>
      <header className="landing-header">
        <div className="landing-wrap landing-header-inner">
          <Link href="/" className="landing-brand" aria-label="Zyphrate home">
            <Image src="/brand/logo-symbol.svg" width={34} height={34} alt="" />
            Zyphrate
          </Link>
          <nav aria-label="Main navigation" className="landing-nav">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <Link href="/tools">Network tools</Link>
          </nav>
          <div className="landing-header-actions">
            <Link className="landing-signin" href="/login">Sign in</Link>
            <Link className="landing-nav-test" href="/speed-test">
              Speed test <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main id="landing-main" className="landing-wrap">
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-hero-copy">
            <p className="landing-kicker"><Activity size={16} aria-hidden="true" /> Network intelligence</p>
            <h1 id="landing-title">Your internet.<br /><em>Understood.</em></h1>
            <p className="landing-intro">
              Measure your speed, find out what might be slowing you down, and see how your connection changes over time.
            </p>
            <div className="landing-hero-actions">
              <TestLink />
              <a className="landing-text-link" href="#features">
                Explore features <ArrowDown size={17} aria-hidden="true" />
              </a>
            </div>
            <p className="landing-guest"><ShieldCheck size={16} aria-hidden="true" /> Free to test. No account required.</p>
          </div>
          <div className="landing-art" aria-hidden="true">
            <Image className="landing-orbit" src="/brand/network-orbit.webp" width={1200} height={800}
              sizes="(max-width: 720px) 92vw, (max-width: 1200px) 48vw, 620px" alt="" preload />
            <div className="signal-chip signal-chip-down">
              <span className="signal-chip-icon"><ArrowDownLeft size={20} /></span>
              <span><strong>Download</strong><small>Transfer speed</small></span>
            </div>
            <div className="signal-chip signal-chip-latency">
              <span className="signal-chip-icon"><Activity size={20} /></span>
              <span><strong>Latency</strong><small>Response time</small></span>
            </div>
          </div>
        </section>

        <div className="landing-capabilities" aria-label="Available measurements and features">
          <span><Gauge size={19} aria-hidden="true" /> Download &amp; upload</span>
          <span><Activity size={19} aria-hidden="true" /> Idle &amp; loaded latency</span>
          <span><Radar size={19} aria-hidden="true" /> Connection diagnostics</span>
          <span><TrendingUp size={19} aria-hidden="true" /> Local test history</span>
        </div>

        <section id="features" className="landing-section" aria-labelledby="feature-title">
          <div className="landing-section-heading">
            <p className="landing-kicker">Features</p>
            <h2 id="feature-title">Go beyond the speed test.</h2>
            <p>Find out what changed, what might be slowing you down, and what your browser can see about your connection.</p>
            <Link className="landing-text-link" href="/tools">
              Browse network tools <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="landing-feature-grid">
            <Link className="landing-glass landing-feature landing-feature-main" href="/detective">
              <span className="landing-feature-icon"><Radar size={24} aria-hidden="true" /></span>
              <span className="landing-feature-arrow"><ArrowUpRight size={20} aria-hidden="true" /></span>
              <div>
                <h3>Connection Detective</h3>
                <p>Use a real measurement to investigate slowdowns, latency spikes and other connection issues.</p>
              </div>
              <div className="detective-radar" aria-hidden="true"><span /><i /><b /></div>
            </Link>
            <Link className="landing-glass landing-feature landing-feature-analytics" href="/analytics">
              <span className="landing-feature-icon"><TrendingUp size={22} aria-hidden="true" /></span>
              <span className="landing-feature-arrow"><ArrowUpRight size={20} aria-hidden="true" /></span>
              <div>
                <h3>Performance Analytics</h3>
                <p>Compare speed and latency across your saved tests.</p>
              </div>
              <div className="analytics-bars" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
            </Link>
            <Link className="landing-glass landing-feature landing-feature-privacy" href="/privacy">
              <span className="landing-feature-icon"><ShieldCheck size={22} aria-hidden="true" /></span>
              <span className="landing-feature-arrow"><ArrowUpRight size={20} aria-hidden="true" /></span>
              <div>
                <h3>Privacy Diagnostics</h3>
                <p>See which connection signals are visible to your browser.</p>
              </div>
            </Link>
          </div>
        </section>

        <section id="how-it-works" className="landing-section" aria-labelledby="workflow-title">
          <div className="landing-section-heading">
            <p className="landing-kicker">How it works</p>
            <h2 id="workflow-title">From a test to an answer.</h2>
          </div>
          <ol className="landing-steps" role="list">
            {steps.map(([title, description], index) => (
              <li className="landing-glass" key={title}>
                <span className="landing-step-number" aria-hidden="true">0{index + 1}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="landing-section landing-faq" aria-labelledby="faq-title">
          <div className="landing-section-heading">
            <h2 id="faq-title">Understand your results.</h2>
            <Link className="landing-text-link" href="/learn/download-speed">
              Read the measurement guides <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="landing-glass landing-questions">
            {questions.map(([title, answer]) => (
              <details key={title}>
                <summary>{title}<ChevronDown size={18} aria-hidden="true" /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="landing-glass landing-bottom-cta" aria-labelledby="cta-title">
          <h2 id="cta-title">See how your connection is doing.</h2>
          <TestLink />
        </section>
      </main>

      <footer className="landing-footer landing-wrap">
        <Link href="/" className="landing-brand" aria-label="Zyphrate home">
          <Image src="/brand/logo-symbol.svg" width={29} height={29} alt="" />
          Zyphrate
        </Link>
        <nav aria-label="Footer">
          <Link href="/methodology">Methodology</Link>
          <Link href="/legal/privacy">Privacy</Link>
          <Link href="/legal/terms">Terms</Link>
        </nav>
      </footer>
    </div>
  );
}
