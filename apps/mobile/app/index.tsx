import { router } from 'expo-router';
import { Button, Copy, Panel, Screen } from '../lib/ui';
export default function Home() {
  return (
    <Screen title="Your Internet. Understood.">
      <Panel>
        <Copy>
          Measure throughput and HTTP response times between this device and a
          configured measurement node.
        </Copy>
        <Button
          label="Open speed test"
          action={() => router.navigate('/speed')}
        />
      </Panel>
    </Screen>
  );
}
