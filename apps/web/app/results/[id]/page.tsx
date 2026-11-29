import { PageTitle, ResultView } from '../../../components/data';
export const metadata = { title: 'Test Result', robots: { index: false } };
export default async function ResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <>
      <PageTitle
        title="Test Result"
        description="Inspect the measurements saved by this browser."
      />
      <ResultView id={id} />
    </>
  );
}
