import { defaultServers, type Server } from '@zyphrate/speedtest-sdk';
import { z } from 'zod';
export const hostedPreview = process.env.NEXT_PUBLIC_HOSTED_PREVIEW === '1';
const registry = z
  .array(
    z.object({
      id: z.string().min(1),
      label: z.string().min(1),
      url: z.url().refine((value) => {
        const url = new URL(value);
        return (
          ['https:', 'http:'].includes(url.protocol) &&
          url.pathname === '/' &&
          !url.search &&
          !url.hash &&
          !url.username &&
          !url.password
        );
      }),
    }),
  )
  .min(1)
  .max(12)
  .refine(
    (items) => new Set(items.map((item) => item.id)).size === items.length,
  );
export function servers(): Server[] {
  if (hostedPreview)
    return [
      { id: 'preview', label: 'Zyphrate public preview', url: '/measure' },
    ];
  const raw = process.env.NEXT_PUBLIC_MEASUREMENT_SERVERS;
  if (!raw) return defaultServers;
  try {
    const parsed = registry.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}
export const apiUrl = hostedPreview
  ? '/api'
  : process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
export function intelligence(path: string, body: unknown) {
  return fetch(apiUrl + '/v1/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  }).then(async (response) => {
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(
        typeof data?.detail === 'string'
          ? data.detail
          : 'Intelligence service returned HTTP ' + response.status,
      );
    }
    return response;
  });
}
