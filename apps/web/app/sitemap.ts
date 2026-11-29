import type { MetadataRoute } from 'next';
import { topics } from '../lib/topics';
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  return origin
    ? [
        '/',
        '/about',
        '/docs',
        '/methodology',
        '/tools',
        '/developers',
        '/downloads',
        ...Object.keys(topics).map((topic) => '/learn/' + topic),
      ].map((path) => ({ url: new URL(path, origin).href }))
    : [];
}
