import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { Shell } from '../components/shell';
import './styles.css';
import './landing.css';
export const metadata: Metadata = {
  title: {
    default: 'Zyphrate | Internet Speed Test & Network Intelligence',
    template: '%s | Zyphrate',
  },
  description:
    'Measure your internet speed, diagnose connection problems and understand network performance with Zyphrate.',
  applicationName: 'Zyphrate',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/brand/favicon.svg', apple: '/brand/apple-touch-icon.png' },
  openGraph: {
    title: 'Zyphrate — Your Internet. Understood.',
    images: ['/brand/og-image.png'],
  },
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  ),
};
export const viewport: Viewport = { themeColor: '#080d19' };
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={GeistSans.variable + ' ' + GeistMono.variable}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{const t=localStorage.getItem('zyphrate-theme');if(t)document.documentElement.dataset.theme=t}catch{}",
          }}
        />
      </head>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
