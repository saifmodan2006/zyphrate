'use client';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  ChartNoAxesCombined,
  ChevronDown,
  CircleHelp,
  Command,
  Gauge,
  Globe,
  History,
  LayoutGrid,
  Menu,
  Monitor,
  Network,
  Radar,
  Search,
  Settings2,
  ShieldCheck,
  SquareTerminal,
  SunMoon,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const groups = [
  {
    label: 'WORKSPACE',
    links: [
      { name: 'Speed Test', href: '/', icon: Gauge },
      { name: 'Dashboard', href: '/dashboard', icon: LayoutGrid },
      { name: 'Test History', href: '/history', icon: History },
      { name: 'Analytics', href: '/analytics', icon: ChartNoAxesCombined },
    ],
  },
  {
    label: 'INTELLIGENCE',
    links: [
      { name: 'Connection Detective', href: '/detective', icon: Radar },
      { name: 'Live Monitor', href: '/monitor', icon: Activity },
      { name: 'Network Tools', href: '/tools', icon: Network },
      { name: 'Privacy', href: '/privacy', icon: ShieldCheck },
    ],
  },
  {
    label: 'RESOURCES',
    links: [
      { name: 'Developers', href: '/developers', icon: SquareTerminal },
      { name: 'Documentation', href: '/docs', icon: BookOpen },
      { name: 'Settings', href: '/settings', icon: Settings2 },
    ],
  },
];
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [condensed, setCondensed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [query, setQuery] = useState('');
  const [offline, setOffline] = useState(false);
  const [update, setUpdate] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const links = groups.flatMap((group) => group.links);
  const current =
    links.find((link) => link.href === path)?.name ??
    (path === '/speed-test'
      ? 'Speed Test'
      : path.startsWith('/results/')
        ? 'Test Results'
        : (path.split('/').filter(Boolean).at(-1) || '').replaceAll('-', ' '));
  const active = (href: string) =>
    href === path || (href === '/' && path === '/speed-test');
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else dialog.current?.showModal();
      }
    };
    const online = () => setOffline(!navigator.onLine);
    online();
    addEventListener('keydown', onKey);
    addEventListener('online', online);
    addEventListener('offline', online);
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((registration) => {
          if (registration.waiting) setUpdate(true);
          registration.addEventListener('updatefound', () =>
            registration.installing?.addEventListener(
              'statechange',
              function () {
                if (
                  this.state === 'installed' &&
                  navigator.serviceWorker.controller
                )
                  setUpdate(true);
              },
            ),
          );
        })
        .catch(() => {});
    }
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('online', online);
      removeEventListener('offline', online);
    };
  }, []);
  function theme() {
    const current = document.documentElement.dataset.theme || 'system';
    const next =
      current === 'system' ? 'dark' : current === 'dark' ? 'light' : 'system';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('zyphrate-theme', next);
    } catch {}
  }
  return (
    <div className={'app-shell' + (condensed ? ' condensed' : '')}>
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <aside className={'sidebar' + (mobile ? ' mobile-open' : '')}>
        <Link href="/" className="brand" onClick={() => setMobile(false)}>
          <Image src="/brand/logo-symbol.svg" alt="" width={34} height={34} />
          <span>
            Zyphrate<small>NETWORK INTELLIGENCE</small>
          </span>
        </Link>
        <nav aria-label="Main navigation">
          {groups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-label">{group.label}</div>
              {group.links.map(({ name, href, icon: Icon }) => (
                <Link
                  key={href}
                  className={active(href) ? 'nav-link active' : 'nav-link'}
                  aria-current={active(href) ? 'page' : undefined}
                  href={href}
                  title={name}
                  onClick={() => setMobile(false)}
                >
                  <Icon size={17} />
                  <span>{name}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link
            href="/status"
            className="nav-link node-link"
            title="Service status"
          >
            <span className="status-dot" />
            <span>Service status</span>
            <ArrowUpRight size={13} />
          </Link>
          <button
            className="nav-link collapse"
            onClick={() => setCondensed(!condensed)}
            aria-label={condensed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <Menu size={17} />
            <span>Collapse sidebar</span>
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label={mobile ? 'Close menu' : 'Open menu'}
              aria-expanded={mobile}
              onClick={() => setMobile(!mobile)}
            >
              {mobile ? <X size={19} /> : <Menu size={19} />}
            </button>
            <span className="desktop-crumb">Workspace</span>
            <ChevronDown className="crumb-arrow" size={13} />
            <strong>{current}</strong>
          </div>
          <div className="top-actions">
            <button
              className="search-trigger"
              aria-label="Search tools"
              onClick={() => dialog.current?.showModal()}
            >
              <Search size={15} />
              <span>Search tools</span>
              <kbd>
                <Command size={11} /> K
              </kbd>
            </button>
            <button
              className="icon-button"
              onClick={theme}
              aria-label="Cycle color theme"
              title="Cycle system, dark and light themes"
            >
              <SunMoon size={18} />
            </button>
            <Link className="sign-in" href="/login">
              Sign in <ArrowUpRight size={14} />
            </Link>
          </div>
        </header>
        {offline && (
          <div role="status" className="notice offline">
            You’re offline. Saved history is available on this device.
          </div>
        )}
        {update && (
          <button
            className="notice offline"
            onClick={async () => {
              const registration =
                await navigator.serviceWorker.getRegistration();
              if (registration?.waiting) {
                navigator.serviceWorker.addEventListener(
                  'controllerchange',
                  () => location.reload(),
                  { once: true },
                );
                registration.waiting.postMessage('activate');
              } else location.reload();
            }}
          >
            Update available. Reload Zyphrate.
          </button>
        )}
        <main id="content" className="content">
          {children}
        </main>
        <footer>
          <Link href="/" className="footer-brand">
            <Image src="/brand/logo-symbol.svg" alt="" width={23} height={23} />{' '}
            Zyphrate
          </Link>
          <span>Beyond Speed. Into Intelligence.</span>
          <nav aria-label="Footer">
            <Link href="/methodology">Methodology</Link>
            <Link href="/legal/privacy">Privacy</Link>
            <Link href="/legal/terms">Terms</Link>
          </nav>
        </footer>
        <nav className="bottom-nav" aria-label="Mobile shortcuts">
          {[links[0], links[1], links[2], links[6]].map(
            ({ href, name, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={active(href) ? 'selected' : ''}
              >
                <Icon size={19} />
                <span>
                  {name === 'Test History'
                    ? 'History'
                    : name === 'Network Tools'
                      ? 'Tools'
                      : name}
                </span>
              </Link>
            ),
          )}
        </nav>
      </div>
      <dialog className="palette" ref={dialog} onClose={() => setQuery('')}>
        <div className="palette-search">
          <Search size={19} />
          <input
            aria-label="Find a page"
            placeholder="Find a page…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            className="icon-button"
            aria-label="Close search"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <div className="palette-items">
          {links
            .filter((link) =>
              link.name.toLowerCase().includes(query.toLowerCase()),
            )
            .map(({ href, name, icon: Icon }) => (
              <button
                key={href}
                onClick={() => {
                  dialog.current?.close();
                  router.push(href);
                }}
              >
                <Icon size={17} />
                {name}
              </button>
            ))}
        </div>
      </dialog>
    </div>
  );
}

export const toolLinks = [
  [
    'Connection Detective',
    '/detective',
    'Find possible causes of connection problems.',
    Radar,
  ],
  [
    'Live Monitor',
    '/monitor',
    'Watch HTTP availability and response times.',
    Activity,
  ],
  [
    'Connection Calculators',
    '/network',
    'Estimate transfer time and convert units.',
    Network,
  ],
  ['DNS Benchmark', '/dns-test', 'Compare configured DNS resolvers.', Globe],
  [
    'Methodology',
    '/methodology',
    'Understand the evidence behind each metric.',
    CircleHelp,
  ],
] as const;
