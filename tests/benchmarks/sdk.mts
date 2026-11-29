import { runTest, type Mode } from '../../packages/speedtest-sdk/index.ts';
const [url, mode = 'standard'] = process.argv.slice(2);
if (!url) throw new Error('Specify the local measurement origin.');
const start = performance.now();
const result = await runTest({
  mode: mode as Mode,
  serverId: 'auto',
  servers: [{ id: 'bench', label: 'Benchmark', url }],
  signal: AbortSignal.timeout(80_000),
  onProgress() {},
});
const {
  downloadMbps,
  uploadMbps,
  idleMs,
  downloadLoadedMs,
  uploadLoadedMs,
  downloadBytes,
  uploadBytes,
  confidence,
  limitations,
} = result;
console.log(
  JSON.stringify({
    downloadMbps,
    uploadMbps,
    idleMs,
    downloadLoadedMs,
    uploadLoadedMs,
    downloadBytes,
    uploadBytes,
    confidence,
    limitations,
    elapsed: (performance.now() - start) / 1000,
  }),
);
