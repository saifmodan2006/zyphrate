import { PageTitle } from '../../components/data';
import { SharedView } from '../../components/share';
export const metadata = {
  title: 'Shared Report',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};
export default function SharedPage() {
  return (
    <>
      <PageTitle
        title="Shared Connection Report"
        description="A summary shared by a Zyphrate user."
      />
      <SharedView />
    </>
  );
}
