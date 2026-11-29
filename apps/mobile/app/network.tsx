import { getNetworkStateAsync } from 'expo-network';
import { useState } from 'react';
import { Button, Copy, Panel, Screen } from '../lib/ui';
export default function Network() {
  const [status, setStatus] = useState('');
  return (
    <Screen title="Network">
      <Panel>
        <Copy>
          Read the connection type and reachability signals this platform
          supplies.
        </Copy>
        <Button
          label="Inspect network"
          action={() => {
            getNetworkStateAsync()
              .then((data) =>
                setStatus(
                  `Type: ${data.type || 'unavailable'} · Connected: ${data.isConnected == null ? 'unknown' : String(data.isConnected)}`,
                ),
              )
              .catch(() => setStatus('Network information is unavailable.'));
          }}
        />
        {status && <Copy>{status}</Copy>}
        <Copy>
          WiFi signal, nearby access points and gateway details require
          platform-specific integrations.
        </Copy>
      </Panel>
    </Screen>
  );
}
