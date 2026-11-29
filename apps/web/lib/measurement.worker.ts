import { runTest } from '@zyphrate/speedtest-sdk';
import type { Mode, Server } from '@zyphrate/speedtest-sdk';

let controller: AbortController | undefined;
self.onmessage = async ({
  data,
}: MessageEvent<{
  cancel?: boolean;
  mode: Mode;
  serverId: string;
  servers: Server[];
  saverMiB: number;
}>) => {
  if (data.cancel) {
    controller?.abort();
    return;
  }
  if (controller) return;
  controller = new AbortController();
  try {
    const result = await runTest({
      ...data,
      signal: controller.signal,
      onProgress: (progress) => self.postMessage({ progress }),
    });
    self.postMessage({ result });
  } catch (error) {
    self.postMessage({
      error: controller.signal.aborted
        ? 'Cancelled'
        : error instanceof Error
          ? error.message
          : 'Measurement failed',
    });
  } finally {
    controller = undefined;
  }
};
