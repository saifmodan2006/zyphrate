import Link from 'next/link';
import { ArrowLeft, Gauge } from 'lucide-react';
import { SpeedTest } from '../../components/speed-test';

export const metadata = { title: 'Speed Test', robots: { index: false } };

export default function SpeedTestPage() {
  return (
    <>
      <header className="speed-intro">
        <Link href="/"><ArrowLeft size={15} aria-hidden="true" /> Back to Zyphrate</Link>
        <h1><Gauge size={30} aria-hidden="true" /> Internet speed test</h1>
        <p>Check how fast your connection sends and receives data, and how quickly it responds.</p>
      </header>
      <SpeedTest />
    </>
  );
}
