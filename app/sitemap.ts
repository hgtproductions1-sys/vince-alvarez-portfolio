import type { MetadataRoute } from 'next';
import { projects } from '@/lib/content';
import { siteUrl } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/samples/buddy-pantry/', '/samples/raw-index/', ...projects.map(project => project.href)].map(path => ({
    url: new URL(path, siteUrl).href,
    changeFrequency: 'monthly',
    priority: path === '/' ? 1 : .7,
  }));
}
