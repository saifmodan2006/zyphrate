import { useApp } from '../lib/state';
import { Copy, Panel, Screen } from '../lib/ui';
export default function Insights() {
  const { rows } = useApp();
  return (
    <Screen title="Saved measurements">
      {rows.length ? (
        rows.map((row) => (
          <Panel key={row.id}>
            <Copy>
              {new Date(row.timestamp).toLocaleString()} · {row.server}
            </Copy>
            <Copy>
              {row.downloadMbps.toFixed(1)} Mbps down ·{' '}
              {row.uploadMbps.toFixed(1)} Mbps up · {row.idleMs.toFixed(1)} ms
              HTTP RTT
            </Copy>
            <Copy>
              {row.confidence} confidence · {row.jitterMs.toFixed(1)} ms jitter
            </Copy>
          </Panel>
        ))
      ) : (
        <Copy>Run a speed test to save a result on this device.</Copy>
      )}
    </Screen>
  );
}
