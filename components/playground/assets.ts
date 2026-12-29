// The Playground's files (public/playground/), and how the collage gets them
// to the visitor ahead of time.
//
// Each file's URL carries a hash of its content (?v=, from next.config.ts, in
// a production build), and next.config.ts serves those cached for good. So a
// returning visitor's browser has every tile's files already and asks the
// server nothing, and a changed file gets a new URL.
//
// A first visit warms them in the background (warmAssets): once the page has
// loaded and gone idle, or as soon as the collage nears the screen, a few at
// a time and at low priority, the tiles on the collage's opening view first.
// Before, every tile's files were asked for at once as the collage came into
// view, and when that burst met a stalled connection (seen on the live site:
// every request hung about 18s, then failed), most tiles stayed blank, since
// nothing asked again. Now a failed file is fetched again, here and in the
// collage (see InfiniteCollageScroll's retry of its images).

const VERSIONS: Record<string, string> = JSON.parse(process.env.PLAYGROUND_ASSETS || "{}");

// A playground file's URL, from its path under public/ ("/playground/…").
export function asset(path: string): string {
  const v = VERSIONS[path];
  return v ? `${path}?v=${v}` : path;
}

// The files the tiles' stylesheets use, by the custom property that holds
// each one's url(). The collage sets a property only once its file has
// loaded, so a stylesheet never holds on to a failed image: until then the
// face, wallpaper or ink simply isn't drawn (and the journal's pen is masked
// out entirely, see JournalTile.css).
export const CSS_ASSETS: Record<string, string> = {
  "--pg-cl-black": "/playground/camerall/black.webp", // CamerallTile.css
  "--pg-cl-black-1": "/playground/camerall/black-1.webp",
  "--pg-cl-black-2": "/playground/camerall/black-2.webp",
  "--pg-cl-white": "/playground/camerall/white.webp",
  "--pg-cl-white-1": "/playground/camerall/white-1.webp",
  "--pg-cl-white-2": "/playground/camerall/white-2.webp",
  "--pg-cl-blue": "/playground/camerall/blue.webp",
  "--pg-cl-blue-1": "/playground/camerall/blue-1.webp",
  "--pg-cl-blue-2": "/playground/camerall/blue-2.webp",
  "--pg-bp-icon-sky": "/playground/brand/sky.webp", // BrandTile.css
  "--pg-dk-wall": "/playground/dock/wall.webp", // DockTile.css
  "--pg-dk-glass-light": "/playground/dock/glass-light.webp",
  "--pg-dk-glass-dark": "/playground/dock/glass-dark.webp",
  "--pg-pw-ink": "/playground/paywall/ink.webp", // PaywallTile.css
  "--pg-jn-pen": "/playground/journal/pen.svg", // JournalTile.css
};

// How many files load at once, and the waits before asking again for one
// that failed.
const CONCURRENCY = 4;
const RETRY_MS = [1000, 3000, 10000];

// Loads every playground file except the poster's film (it loads when a
// poster plays), in the order `rank` gives (lowest first), and calls `loaded`
// with each file's path as it arrives. The images are held, so they stay in
// the browser's memory cache. Returns a stop.
export function warmAssets(rank: (path: string) => number, loaded: (path: string) => void): () => void {
  let stopped = false;
  const held: HTMLImageElement[] = [];
  const timers = new Set<number>();
  const queue = Object.keys(VERSIONS)
    .filter((path) => !path.endsWith(".mp4"))
    .sort((a, b) => rank(a) - rank(b));

  const load = (path: string, attempt = 0): Promise<void> =>
    new Promise((resolve) => {
      if (stopped) return resolve();
      const img = new Image();
      img.fetchPriority = "low";
      img.onload = () => {
        held.push(img);
        if (!stopped) loaded(path);
        resolve();
      };
      img.onerror = () => {
        if (stopped || attempt >= RETRY_MS.length) return resolve();
        const timer = window.setTimeout(() => {
          timers.delete(timer);
          load(path, attempt + 1).then(resolve);
        }, RETRY_MS[attempt]);
        timers.add(timer);
      };
      img.src = asset(path);
    });

  const worker = async () => {
    while (!stopped && queue.length > 0) await load(queue.shift()!);
  };
  for (let i = 0; i < CONCURRENCY; i++) worker();

  return () => {
    stopped = true;
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    held.length = 0;
  };
}
