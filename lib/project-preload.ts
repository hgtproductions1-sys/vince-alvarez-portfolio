import type { Project } from './content';

type PreviewProject = Pick<Project, 'image'>;
export type PreviewReadiness = { loaded: number; failed: number; total: number };

const imageRequests = new Map<string, Promise<boolean>>();
type ImageRequest = { source: string; priority: 'high' | 'low'; resolve: (loaded: boolean) => void };
const priorityRequests: ImageRequest[] = [];
const deferredRequests: ImageRequest[] = [];
const backgroundQueue = new Set<string>();
let activeRequests = 0;
let backgroundScheduled = false;

function runImageRequests() {
  while (activeRequests < 2 && priorityRequests.length + deferredRequests.length > 0) {
    const request = (priorityRequests.shift() || deferredRequests.shift()) as ImageRequest;
    activeRequests++;
    const image = new Image();
    image.decoding = 'async';
    image.fetchPriority = request.priority;
    const finish = (loaded: boolean) => {
      activeRequests--;
      request.resolve(loaded);
      runImageRequests();
    };
    image.onload = async () => {
      // A failed decode after a successful load can still be painted by the
      // browser. A missing image settles readiness without blocking the page.
      try { await image.decode(); } catch {}
      finish(true);
    };
    image.onerror = () => finish(false);
    image.src = request.source;
  }
}

function decodePreview(source: string, priority: 'high' | 'low'): Promise<boolean> {
  const existing = imageRequests.get(source);
  if (existing) return existing;

  const request = new Promise<boolean>(resolve => {
    const queue = priority === 'high' ? priorityRequests : deferredRequests;
    queue.push({ source, priority, resolve });
  });
  imageRequests.set(source, request);
  runImageRequests();
  return request;
}

function warmNextPreview() {
  if (backgroundScheduled || backgroundQueue.size === 0) return;
  backgroundScheduled = true;

  const warm = () => {
    const source = backgroundQueue.values().next().value as string;
    backgroundQueue.delete(source);
    void decodePreview(source, 'low').finally(() => {
      backgroundScheduled = false;
      warmNextPreview();
    });
  };

  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(warm, { timeout: 1500 });
  else window.setTimeout(warm, 100);
}

/** Prepare the visible project and its immediate neighbours before entry.
 * The remaining covers decode one at a time while the browser is idle.
 * Opening readiness and the deck share these promises and decoded resources.
 */
export async function preloadProjectPreviews(projects: PreviewProject[], centerIndex = 0): Promise<PreviewReadiness> {
  if (projects.length === 0 || typeof Image === 'undefined') return { loaded: 0, failed: 0, total: 0 };

  const count = projects.length;
  const center = ((Math.round(centerIndex) % count) + count) % count;
  const initialSources = [...new Set([center, (center + 1) % count, (center + count - 1) % count].map(index => projects[index].image))];
  const results = await Promise.all(initialSources.map(source => decodePreview(source, 'high')));

  for (const project of projects) {
    if (!imageRequests.has(project.image)) backgroundQueue.add(project.image);
  }
  warmNextPreview();

  const loaded = results.filter(Boolean).length;
  return { loaded, failed: results.length - loaded, total: results.length };
}

/** Opening readiness can prepare the whole modest cover collection. Work is
 * shared with the deck and stays capped at two simultaneous image decodes.
 */
export async function preloadAllProjectPreviews(projects: PreviewProject[]): Promise<PreviewReadiness> {
  if (projects.length === 0 || typeof Image === 'undefined') return { loaded: 0, failed: 0, total: 0 };
  const sources = [...new Set(projects.map(project => project.image))];
  const results = await Promise.all(sources.map(source => decodePreview(source, 'high')));
  const loaded = results.filter(Boolean).length;
  return { loaded, failed: results.length - loaded, total: results.length };
}
