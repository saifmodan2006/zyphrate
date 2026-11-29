import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Card, PageTitle } from '../../../components/display';
import { topics } from '../../../lib/topics';
const exists = (value: string): value is keyof typeof topics =>
  Object.hasOwn(topics, value);
export function generateStaticParams() {
  return Object.keys(topics).map((topic) => ({ topic }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ topic: string }>;
}) {
  const { topic } = await params;
  if (!exists(topic)) return {};
  return {
    title: topics[topic][0],
    description: topics[topic][1],
    ...(process.env.NEXT_PUBLIC_SITE_URL
      ? { alternates: { canonical: '/learn/' + topic } }
      : {}),
  };
}
export default async function Learn({
  params,
}: {
  params: Promise<{ topic: string }>;
}) {
  const { topic } = await params;
  if (!exists(topic)) notFound();
  const [title, description, interpretation, action] = topics[topic];
  return (
    <>
      <PageTitle title={title} description={description} />
      <Card title="How to interpret it">
        <p>{interpretation}</p>
        <p>{action}</p>
      </Card>
      <Card title="Try it on your connection">
        <p>
          <Link href="/#speed-test">Run a speed test</Link> ·{' '}
          <Link href="/methodology">Read the measurement methodology</Link>
        </p>
      </Card>
      <Card title="More connection guides">
        <ul>
          {Object.entries(topics)
            .filter(([key]) => key !== topic)
            .map(([key, [label]]) => (
              <li key={key}>
                <Link href={'/learn/' + key}>{label}</Link>
              </li>
            ))}
        </ul>
      </Card>
    </>
  );
}
