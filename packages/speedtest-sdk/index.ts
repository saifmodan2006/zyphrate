export const MiB = 1_048_576;
export const modes = {
  quick: { budget: 24 * MiB, seconds: 3, lanes: 2, pings: 5 },
  standard: { budget: 120 * MiB, seconds: 10, lanes: 3, pings: 8 },
  expert: { budget: 256 * MiB, seconds: 18, lanes: 3, pings: 14 },
  saver: { budget: 8 * MiB, seconds: 4, lanes: 1, pings: 5 },
} as const;
export type Mode = keyof typeof modes;
export type Phase =
  | 'Idle'
  | 'Preparing'
  | 'Checking available servers'
  | 'Selecting server'
  | 'Measuring idle latency'
  | 'Download warm-up'
  | 'Download measurement'
  | 'Upload warm-up'
  | 'Upload measurement'
  | 'Additional stability checks'
  | 'Processing results'
  | 'Completed'
  | 'Cancelled'
  | 'Failed';
export type Server = { id: string; label: string; url: string };
export type MeasurementRuntime = {
  fetch?: typeof fetch;
  randomFill: (data: Uint8Array<ArrayBuffer>) => void;
  uuid: () => string;
  any: (signals: AbortSignal[]) => AbortSignal;
  timeout: (milliseconds: number) => AbortSignal;
};
const browser: MeasurementRuntime = {
  randomFill: (data) => {
    crypto.getRandomValues(data);
  },
  uuid: () => crypto.randomUUID(),
  any: (signals) => AbortSignal.any(signals),
  timeout: (milliseconds) => AbortSignal.timeout(milliseconds),
};
type Progress = { phase: Phase; percent: number; mbps: number };
type Sample = {
  direction: 'download' | 'upload';
  seconds: number;
  mbps: number;
};
export type Result = {
  id: string;
  timestamp: string;
  server: string;
  serverId: string;
  mode: Mode;
  downloadMbps: number;
  uploadMbps: number;
  idleMs: number;
  jitterMs: number;
  minMs: number;
  maxMs: number;
  meanMs: number;
  p95Ms: number;
  recoveryMs: number | null;
  downloadLoadedMs: number | null;
  uploadLoadedMs: number | null;
  packetLossPercent: null;
  downloadBytes: number;
  uploadBytes: number;
  budgetBytes: number;
  confidence: 'standard' | 'limited';
  limitations: string[];
  samples: Sample[];
};
export const defaultServers: Server[] = [
  {
    id: 'local',
    label: 'Local measurement node',
    url: 'http://localhost:8080',
  },
];

export const median = (values: number[]) => {
  const ordered = [...values].sort((a, b) => a - b);
  const middle = Math.floor(ordered.length / 2);
  return ordered.length % 2
    ? ordered[middle]
    : (ordered[middle - 1] + ordered[middle]) / 2;
};
export const throughput = (bytes: number, seconds: number) =>
  (bytes * 8) / (Math.max(seconds, 0.001) * 1_000_000);

function randomPayload(size: number, runtime: MeasurementRuntime) {
  const data = new Uint8Array(size);
  for (let offset = 0; offset < size; offset += 65536) {
    runtime.randomFill(data.subarray(offset, Math.min(offset + 65536, size)));
  }
  return data;
}

async function request(
  runtime: MeasurementRuntime,
  server: Server,
  path: string,
  signal: AbortSignal,
  init: RequestInit = {},
) {
  const send = runtime.fetch ?? fetch;
  const response = await send(server.url.replace(/\/$/, '') + path, {
    ...init,
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal,
  });
  if (!response.ok)
    throw new Error('Measurement node returned HTTP ' + response.status);
  return response;
}
export async function ping(
  server: Server,
  signal: AbortSignal,
  runtime = browser,
) {
  const start = performance.now();
  await request(
    runtime,
    server,
    '/v1/ping',
    runtime.any([signal, runtime.timeout(2500)]),
  );
  return performance.now() - start;
}

function requireActive(signal: AbortSignal) {
  if (signal.aborted) throw new Error('Measurement cancelled.');
}

async function choose(
  servers: Server[],
  selected: string,
  signal: AbortSignal,
  runtime: MeasurementRuntime,
) {
  const options =
    selected === 'auto'
      ? servers
      : servers.filter((server) => server.id === selected);
  const candidates = await Promise.allSettled(
    options.map(async (server) => {
      await request(
        runtime,
        server,
        '/ready',
        runtime.any([signal, runtime.timeout(3000)]),
      );
      await ping(server, signal, runtime);
      return {
        server,
        latency: median([
          await ping(server, signal, runtime),
          await ping(server, signal, runtime),
        ]),
      };
    }),
  );
  requireActive(signal);
  return candidates
    .flatMap((item) => (item.status === 'fulfilled' ? [item.value] : []))
    .sort((a, b) => a.latency - b.latency);
}

export async function runTest({
  mode,
  serverId,
  servers,
  signal,
  onProgress,
  saverMiB,
  runtime = browser,
}: {
  mode: Mode;
  serverId: string;
  servers: Server[];
  signal: AbortSignal;
  onProgress: (progress: Progress) => void;
  saverMiB?: number;
  runtime?: MeasurementRuntime;
}): Promise<Result> {
  const settings = modes[mode];
  const budget =
    mode === 'saver'
      ? Math.min(32, Math.max(2, Math.floor(saverMiB ?? 8))) * MiB
      : settings.budget;
  const stage = (phase: Phase, percent: number, mbps = 0) =>
    onProgress({ phase, percent, mbps });
  stage('Preparing', 2);
  // Prepare bytes before starting the transfer clock.
  const payload = randomPayload(
    Math.min(8 * MiB, Math.floor(budget / 4)),
    runtime,
  );
  stage('Checking available servers', 5);
  const candidates = await choose(servers, serverId, signal, runtime);
  stage('Selecting server', 8);
  let server: Server | undefined;
  let token = '';
  for (const candidate of candidates) {
    try {
      const response = await request(
        runtime,
        candidate.server,
        '/v1/test-sessions',
        runtime.any([signal, runtime.timeout(3500)]),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ budgetBytes: budget }),
        },
      );
      const session = await response.json();
      if (
        typeof session.token !== 'string' ||
        !/^[a-f0-9]{64}$/.test(session.token)
      )
        throw new Error('Invalid session');
      token = session.token;
      server = candidate.server;
      break;
    } catch {
      requireActive(signal);
    }
  }
  if (!server)
    throw new Error(
      'No measurement node is available. Check the server selection and try again.',
    );
  const node = server;

  async function transfer(
    direction: 'download' | 'upload',
    size: number,
    transferSignal: AbortSignal,
    count: (bytes: number) => void,
  ) {
    const headers = { Authorization: 'Bearer ' + token };
    const response = await request(
      runtime,
      node,
      '/v1/' + direction + '?bytes=' + size,
      transferSignal,
      direction === 'upload'
        ? {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/octet-stream' },
            body: payload.subarray(0, size),
          }
        : { headers },
    );
    if (direction === 'upload') {
      const { acceptedBytes } = await response.json();
      if (acceptedBytes !== size)
        throw new Error('Upload acknowledgement did not match the request.');
      count(acceptedBytes);
      return;
    }
    if (!response.body)
      throw new Error('This browser does not support streamed downloads.');
    const reader = response.body.getReader();
    let received = 0;
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        received += chunk.value.byteLength;
        count(chunk.value.byteLength);
      }
    } finally {
      reader.releaseLock();
    }
    if (received !== size)
      throw new Error('Download ended before all bytes arrived.');
  }

  stage('Measuring idle latency', 12);
  const idle: number[] = [];
  await ping(node, signal, runtime);
  for (let i = 0; i < settings.pings; i++)
    idle.push(await ping(node, signal, runtime));
  const limitations: string[] = [];
  const samples: Sample[] = [];
  const warm = Math.min(Math.floor(budget / 16), 1024 * 1024);
  const directionBudget = Math.floor((budget - warm * 2) / 2);

  async function measure(
    direction: 'download' | 'upload',
    startPercent: number,
  ) {
    const title = direction === 'download' ? 'Download' : 'Upload';
    stage((title + ' warm-up') as Phase, startPercent);
    const warmStart = performance.now();
    await transfer(
      direction,
      warm,
      runtime.any([signal, runtime.timeout(20_000)]),
      () => {},
    );
    let chunk = Math.max(
      32_768,
      Math.min(
        payload.length,
        Math.ceil((warm / Math.max(1, performance.now() - warmStart)) * 450),
      ),
    );
    let reserved = 0;
    let actual = 0;
    let lastSample = 0;
    const loaded: number[] = [];
    const phase = (title + ' measurement') as Phase;
    const stop = new AbortController();
    const deadline = runtime.timeout(settings.seconds * 1000);
    const phaseSignal = runtime.any([signal, deadline, stop.signal]);
    stage(phase, startPercent + 3);
    const started = performance.now();
    function update(bytes: number) {
      actual += bytes;
      const elapsed = (performance.now() - started) / 1000;
      if (elapsed - lastSample >= 0.2) {
        lastSample = elapsed;
        const mbps = throughput(actual, elapsed);
        samples.push({ direction, seconds: elapsed, mbps });
        stage(
          phase,
          Math.min(
            startPercent + 30,
            startPercent + 3 + (27 * elapsed) / settings.seconds,
          ),
          mbps,
        );
      }
    }
    async function lane() {
      while (!phaseSignal.aborted && reserved < directionBudget) {
        const size = Math.min(chunk, directionBudget - reserved);
        reserved += size;
        const at = performance.now();
        await transfer(direction, size, phaseSignal, update);
        const elapsed = Math.max(1, performance.now() - at);
        chunk = Math.max(
          32768,
          Math.min(payload.length, Math.round((size * 400) / elapsed)),
        );
      }
    }
    const lanes = Array.from({ length: settings.lanes }, () =>
      lane().catch((error) => {
        if (!phaseSignal.aborted) {
          stop.abort();
          throw error;
        }
      }),
    );
    const probe = (async () => {
      while (!phaseSignal.aborted) {
        await new Promise((resolve) => setTimeout(resolve, 225));
        if (phaseSignal.aborted) break;
        try {
          const ms = await ping(node, phaseSignal, runtime);
          if (!phaseSignal.aborted) loaded.push(ms);
        } catch {
          /* Missing probes remain unavailable. */
        }
      }
    })();
    const transfers = await Promise.allSettled(lanes);
    const seconds = (performance.now() - started) / 1000;
    stop.abort();
    await probe;
    requireActive(signal);
    for (const laneResult of transfers)
      if (laneResult.status === 'rejected') throw laneResult.reason;
    if (!actual)
      throw new Error(
        title +
          ' did not transfer any confirmed bytes. Try a different mode or server.',
      );
    if (seconds < 2)
      limitations.push(
        title + ' exhausted its data budget in under two seconds.',
      );
    if (direction === 'upload' && deadline.aborted && actual < reserved)
      limitations.push(
        'Upload excludes requests without a server acknowledgement.',
      );
    if (loaded.length < 2)
      limitations.push(title + ' had too few loaded latency probes.');
    const mbps = throughput(actual, seconds);
    samples.push({ direction, seconds, mbps });
    return {
      mbps,
      bytes: actual,
      loadedMs: loaded.length >= 2 ? median(loaded) : null,
    };
  }

  const download = await measure('download', 18);
  const upload = await measure('upload', 52);
  stage('Additional stability checks', 88);
  let recoveryMs: number | null = null;
  try {
    recoveryMs = await ping(node, signal, runtime);
  } catch {
    requireActive(signal);
  }
  stage('Processing results', 97);
  const sorted = [...idle].sort((a, b) => a - b);
  const jitter = idle
    .slice(1)
    .map((value, index) => Math.abs(value - idle[index]));
  if (mode === 'quick' || mode === 'saver')
    limitations.push('Short test profile with fewer samples.');
  const result: Result = {
    id: runtime.uuid(),
    timestamp: new Date().toISOString(),
    server: node.label,
    serverId: node.id,
    mode,
    downloadMbps: download.mbps,
    uploadMbps: upload.mbps,
    idleMs: median(idle),
    jitterMs: jitter.reduce((a, b) => a + b, 0) / jitter.length,
    minMs: sorted[0],
    maxMs: sorted[sorted.length - 1],
    meanMs: idle.reduce((a, b) => a + b, 0) / idle.length,
    p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
    recoveryMs,
    downloadLoadedMs: download.loadedMs,
    uploadLoadedMs: upload.loadedMs,
    packetLossPercent: null,
    downloadBytes: download.bytes,
    uploadBytes: upload.bytes,
    budgetBytes: budget,
    confidence: limitations.length ? 'limited' : 'standard',
    limitations,
    samples,
  };
  stage('Completed', 100);
  return result;
}
