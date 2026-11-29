import { notFound } from 'next/navigation';
import { Card, PageTitle } from '../../../components/data';
export const metadata = { robots: { index: false } };
export default async function LegalPage({
  params,
}: {
  params: Promise<{ policy: string }>;
}) {
  const { policy } = await params;
  if (policy === 'privacy')
    return (
      <>
        <PageTitle
          title="Privacy"
          description="How the self-hosted software handles measurement data."
        />
        <Card title="Storage and transfers">
          <p>
            Guest results stay in your browser. A measurement node sees the
            connecting IP address while enforcing session limits. Upload
            payloads are counted and discarded.
          </p>
          <p>
            Opt-in analysis sends selected metrics to the intelligence API.
            Cloud sync stores a measurement under your account. Device
            registration stores device identifiers, submitted probe readings and
            a hashed credential. You can delete guest history, cloud
            measurements or registered nodes through their respective screens.
          </p>
          <p>
            The operator of a hosted instance is responsible for its data
            handling, logs, retention and applicable legal disclosures.
          </p>
        </Card>
      </>
    );
  if (policy === 'terms')
    return (
      <>
        <PageTitle
          title="Terms of Use"
          description="Conditions for using the self-hosted software."
        />
        <Card title="Use of the software">
          <p>
            Use test nodes and local diagnostic devices with permission.
            Measurements describe the observed connection to a selected target
            under the conditions of the test. Forecasts, suitability scores and
            diagnostics are decision aids with documented uncertainty.
          </p>
          <p>
            The repository license governs use and redistribution of the
            software. Hosted operators can apply their own service terms.
          </p>
        </Card>
      </>
    );
  notFound();
}
