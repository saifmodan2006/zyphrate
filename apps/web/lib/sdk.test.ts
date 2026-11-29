import { describe, expect, it } from 'vitest';
import { median, MiB, modes, throughput } from '@zyphrate/speedtest-sdk';
describe('measurement math', () => {
  it('converts confirmed bytes to decimal megabits per second', () => {
    expect(throughput(2_000_000, 2)).toBe(8);
    expect(throughput(MiB, 1)).toBeCloseTo(8.388608);
  });
  it('sorts observations without changing their arrival order', () => {
    const rows = [8, 3, 9, 4];
    expect(median(rows)).toBe(6);
    expect(rows).toEqual([8, 3, 9, 4]);
  });
  it('offers bounded payload presets', () => {
    expect(modes.saver.budget).toBeLessThan(modes.quick.budget);
    expect(modes.standard.budget).toBeLessThan(modes.expert.budget);
    expect(modes.expert.budget).toBe(256 * MiB);
  });
});
