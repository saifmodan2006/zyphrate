import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Account, Devices, Heatmap } from '../../components/community';
import {
  Calculator,
  DNSView,
  Monitor,
  PrivacyView,
  SettingsView,
  StatusView,
  WebLens,
} from '../../components/tools';
import { Card, HistoryView, PageTitle } from '../../components/data';
import { IntelligenceView } from '../../components/intelligence';
import { RevokeShare } from '../../components/share';
import { apiUrl } from '../../lib/config';

const pages = {
  dashboard: [
    'Network Dashboard',
    'Review the latest measurements saved in this browser.',
  ],
  history: [
    'Test History',
    'Filter past tests, open individual results and export measurement data.',
  ],
  analytics: [
    'Performance Analytics',
    'Compare historical throughput and analyze selected results.',
  ],
  detective: [
    'Connection Detective',
    'Investigate connection problems using the evidence from a saved measurement.',
  ],
  monitor: [
    'Live Monitor',
    'Measure browser-to-node availability and HTTP round-trip latency.',
  ],
  network: [
    'Network Calculators',
    'Translate throughput into transfer times and inspect local capability requirements.',
  ],
  'wifi-heatmap': [
    'WiFi Heatmap',
    'Plot your measured WiFi readings and estimate coverage between sampled positions.',
  ],
  gaming: [
    'Gaming Connection Analysis',
    'Assess throughput, latency and jitter against documented gaming targets.',
  ],
  streaming: [
    'Streaming Suitability',
    'Compare your measured download rate to planning targets for video streaming.',
  ],
  'video-call': [
    'Video Call Readiness',
    'Assess two-way throughput and response time for a simulated planning scenario.',
  ],
  'dns-test': [
    'DNS Benchmark',
    'Compare response times for a public domain using configured DNS resolvers.',
  ],
  'web-lens': [
    'Zyphrate WebLens',
    'Measure HTTP phase timing to a configured endpoint.',
  ],
  privacy: [
    'Privacy Diagnostics',
    'Inspect browser capabilities and manage control of your measurement data.',
  ],
  'isp-audit': [
    'ISP Plan Auditor',
    'Compare measured throughput with your advertised service plan.',
  ],
  compare: [
    'Before & After',
    'Evaluate the difference between two saved measurements.',
  ],
  forecast: [
    'Forecast & Anomalies',
    'Evaluate historical trends against time-ordered baselines.',
  ],
  copilot: [
    'Zyphrate Copilot',
    'Ask a supported troubleshooting question about a saved test.',
  ],
  devices: [
    'Monitoring Devices',
    'Register, list and revoke access for authorized monitoring devices.',
  ],
  nodes: [
    'Zyphrate Node',
    'Manage Raspberry Pi and other always-on network monitors.',
  ],
  reports: [
    'Connection Reports',
    'Export your measurements and generate a printable PDF.',
  ],
  alerts: [
    'Availability Incidents',
    'Review intervals of unreachable device test endpoints.',
  ],
  developers: [
    'Developers',
    'Build against the versioned measurement and intelligence APIs.',
  ],
  downloads: [
    'Desktop & Mobile',
    'Install the Python agent from source or run a local mobile development build.',
  ],
  settings: [
    'Settings',
    'Change this browser’s theme and manage locally stored tests.',
  ],
  about: ['About Zyphrate', 'Beyond Speed. Into Intelligence.'],
  docs: [
    'Documentation',
    'Start testing, understand the architecture and connect optional services.',
  ],
  methodology: [
    'Measurement Methodology',
    'What Zyphrate measures, how it calculates results and where confidence is limited.',
  ],
  status: [
    'Service Status',
    'Check readiness for the services configured for this browser.',
  ],
  login: [
    'Sign In',
    'Access cloud results and monitoring devices when account services are configured.',
  ],
  register: ['Register', 'Create an account for optional cloud features.'],
  tools: [
    'Network Tools',
    'Choose a measurement, diagnostic or analysis tool.',
  ],
} as const;
type Section = keyof typeof pages;
const isPage = (id: string): id is Section => Object.hasOwn(pages, id);
const publicPages = [
  'methodology',
  'about',
  'docs',
  'developers',
  'tools',
  'downloads',
];
export function generateStaticParams() {
  return Object.keys(pages).map((section) => ({ section }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  if (!isPage(section)) return {};
  const [title, description] = pages[section];
  return {
    title,
    description,
    robots: { index: publicPages.includes(section) },
    ...(process.env.NEXT_PUBLIC_SITE_URL && publicPages.includes(section)
      ? { alternates: { canonical: '/' + section } }
      : {}),
  };
}
function Documentation({ section }: { section: Section }) {
  if (section === 'methodology')
    return (
      <>
        <Card title="Throughput and latency">
          <p>
            Throughput equals confirmed payload bytes × 8 ÷ elapsed seconds ÷
            1,000,000. Download uses streamed bytes read by the worker. Upload
            uses acknowledged requests. Direction-specific warm-up payloads are
            excluded.
          </p>
          <p>
            Idle latency is the median browser HTTP round-trip time. P95 uses
            nearest rank. Jitter is the mean absolute change between successive
            idle samples. The loaded value is the median of at least two probes
            completed while a transfer was active.
          </p>
          <p>
            Packet loss remains unavailable in the HTTP protocol. HTTP failures
            are treated as request failures, and Ethernet or WiFi link rates
            require native data.
          </p>
        </Card>
        <Card title="Confidence and Quality Index">
          <p>
            ZQI v1 weights download 20%, upload 15%, idle latency 20%, jitter
            15%, measured packet loss 15%, and loaded latency increase 15%. The
            available weights are renormalized and reported as a separate
            completeness figure.
          </p>
          <p>
            Full throughput credit is at 100 Mbps down and 25 Mbps up. Latency
            falls linearly from full to zero credit across 15–200 ms, jitter
            across 2–45 ms, packet loss across 0–8%, and the worst directional
            loaded latency increase across 5–200 ms. These targets are
            provisional.
          </p>
          <p>
            Short runs, scarce loaded probes and unacknowledged upload requests
            reduce confidence. Timing and results apply to the path to the
            selected server.
          </p>
        </Card>
      </>
    );
  if (section === 'developers')
    return (
      <>
        <Card title="REST API and TypeScript SDK">
          <p>
            The Python service publishes an OpenAPI document and interactive
            reference.
          </p>
          <p>
            <a href={apiUrl + '/docs'}>Interactive API reference</a> ·{' '}
            <a href={apiUrl + '/openapi.json'}>OpenAPI JSON</a>
          </p>
          <pre className="code">
            {
              'POST /v1/test-sessions { "budgetBytes": 8388608 }\nGET /v1/download?bytes=1048576\nPOST /v1/upload?bytes=1048576\nAuthorization: Bearer <short-lived session token>'
            }
          </pre>
          <p>
            Transfers go directly to the measurement node. The TypeScript SDK in
            packages/speedtest-sdk handles node selection and test execution.
          </p>
        </Card>
        <Card title="Scopes">
          <p>
            Measurement sessions permit bounded transfers on their issuing node.
            Account credentials authorize private cloud history. Device tokens
            permit monitoring submissions for one device.
          </p>
        </Card>
      </>
    );
  if (section === 'downloads')
    return (
      <>
        <Card title="Desktop Agent and CLI">
          <p>Install Python 3.12 and uv, then from the repository run:</p>
          <pre className="code">
            {
              'uv run --project apps/desktop-agent --extra gui zyphrate-agent\nuv run --project apps/desktop-agent zyphrate --help'
            }
          </pre>
          <p>
            Use the CLI for local address information, DNS, loopback or
            configured speed nodes, and SQLite-backed connectivity monitoring.
          </p>
        </Card>
        <Card title="Mobile and edge builds">
          <p>
            Start the Expo project from apps/mobile against a reachable HTTPS
            measurement node. For a headless Raspberry Pi or Linux host, the
            optional Compose node profile runs the monitoring agent.
          </p>
          <p>
            <Link href="/nodes">Register a monitoring node</Link>
          </p>
        </Card>
      </>
    );
  if (section === 'tools')
    return (
      <div className="feature-grid">
        {(
          [
            'detective',
            'monitor',
            'network',
            'dns-test',
            'web-lens',
            'privacy',
            'gaming',
            'streaming',
            'video-call',
            'wifi-heatmap',
            'isp-audit',
            'compare',
            'forecast',
            'copilot',
          ] as const
        ).map((id) => (
          <Link className="panel feature" key={id} href={'/' + id}>
            <strong>{pages[id][0]}</strong>
            <p>{pages[id][1]}</p>
          </Link>
        ))}
      </div>
    );
  return (
    <>
      <Card
        title={
          section === 'about'
            ? 'An open-source network workspace'
            : 'Start the core services'
        }
      >
        <p>
          Zyphrate measures your connection from your device to a configured
          server. It combines bounded Go transfers, a TypeScript browser worker
          and Python analysis. Guest testing works independently of Python and
          PostgreSQL.
        </p>
        <pre className="code">docker compose up --build</pre>
        <p>
          Open localhost on port 3000. The measurement node listens on port 8080
          and the API on port 8000. Configure a reachable TLS-enabled
          measurement origin and the browser origin before publishing.
        </p>
      </Card>
      <Card title="Learn and configure">
        <ul>
          <li>
            <Link href="/methodology">Measurement and ZQI methodology</Link>
          </li>
          <li>
            <Link href="/developers">APIs and scopes</Link>
          </li>
          <li>
            <Link href="/downloads">Desktop, node and mobile setup</Link>
          </li>
          <li>
            <Link href="/status">Service readiness</Link>
          </li>
        </ul>
      </Card>
    </>
  );
}
function View({ section }: { section: Section }) {
  switch (section) {
    case 'dashboard':
    case 'history':
    case 'analytics':
      return <HistoryView view={section} />;
    case 'reports':
      return (
        <>
          <HistoryView view={section} />
          <RevokeShare />
        </>
      );
    case 'detective':
    case 'gaming':
    case 'streaming':
    case 'video-call':
    case 'compare':
    case 'forecast':
    case 'isp-audit':
    case 'copilot':
      return <IntelligenceView view={section} />;
    case 'monitor':
      return <Monitor />;
    case 'network':
      return (
        <>
          <Calculator />
          <Card title="Local network details">
            <p>
              Interface addresses and link details are available in the desktop
              agent when supported by your operating system.
            </p>
            <Link href="/downloads">Get the agent</Link>
          </Card>
        </>
      );
    case 'wifi-heatmap':
      return <Heatmap />;
    case 'dns-test':
      return <DNSView />;
    case 'web-lens':
      return <WebLens />;
    case 'privacy':
      return <PrivacyView />;
    case 'devices':
    case 'nodes':
    case 'alerts':
      return <Devices view={section} />;
    case 'settings':
      return <SettingsView />;
    case 'status':
      return <StatusView />;
    case 'login':
    case 'register':
      return <Account register={section === 'register'} />;
    default:
      return <Documentation section={section} />;
  }
}
export default async function SectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!isPage(section)) notFound();
  return (
    <>
      <PageTitle title={pages[section][0]} description={pages[section][1]} />
      <View section={section} />
    </>
  );
}
