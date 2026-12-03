let portraitPrepared = false;
const portraitListeners = new Set<() => void>();

// Both a rendered portrait and its static fallback make the hero usable.
export function reportPortraitPrepared() {
  portraitPrepared = true;
  for (const listener of portraitListeners) listener();
  portraitListeners.clear();
}

export function waitForPortrait(signal: AbortSignal): Promise<void> {
  if (portraitPrepared) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const ready = () => {
      signal.removeEventListener('abort', abort);
      portraitListeners.delete(ready);
      resolve();
    };
    const abort = () => {
      portraitListeners.delete(ready);
      reject(new DOMException('Preparation stopped', 'AbortError'));
    };
    if (signal.aborted) abort();
    else {
      portraitListeners.add(ready);
      signal.addEventListener('abort', abort, { once: true });
    }
  });
}
