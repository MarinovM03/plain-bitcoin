import { CACHE_PREFIX, isAsset, isImmutable, keepable, pageKey, staleCaches } from './plan.ts';

/** Filled in by the build: this version's id, its pages and the files to keep. */
declare const __PB_VERSION__: string;
declare const __PB_PAGES__: readonly string[];
declare const __PB_FILES__: readonly string[];

interface WaitEvent extends Event {
    waitUntil(promise: Promise<unknown>): void;
}

interface FetchEvent extends WaitEvent {
    request: Request;
    respondWith(response: Promise<Response>): void;
}

interface MessageWaitEvent extends WaitEvent {
    data: unknown;
}

interface Worker {
    location: Location;
    skipWaiting(): Promise<void>;
    clients: { claim(): Promise<void> };
    addEventListener(type: 'install' | 'activate', listener: (event: WaitEvent) => void): void;
    addEventListener(type: 'fetch', listener: (event: FetchEvent) => void): void;
    addEventListener(type: 'message', listener: (event: MessageWaitEvent) => void): void;
}

const worker = self as unknown as Worker;
const PAGES: readonly string[] = __PB_PAGES__;
const FILES: readonly string[] = __PB_FILES__;
const CACHE = `${CACHE_PREFIX}${__PB_VERSION__}`;
/** A page that takes longer than this online is served from the cache instead. */
const PAGE_WAIT_MS = 3000;

/** A host may answer a page through a redirect; a cached copy must not carry that, or the browser refuses it. */
async function plain(response: Response): Promise<Response> {
    if (!response.redirected) return response;
    return new Response(await response.blob(), {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
    });
}

async function store(cache: Cache, path: string): Promise<void> {
    const response = await fetch(path, { cache: 'reload', credentials: 'omit' });
    if (!(PAGES.includes(path) ? response.ok : isAsset(response))) throw new Error(`${path}: ${response.status}`);
    await cache.put(path, await plain(response));
}

worker.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE)
            .then((cache) => Promise.all([...PAGES, ...FILES].map((path) => store(cache, path))))
            .then(() => worker.skipWaiting()),
    );
});

worker.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((names) => Promise.all(staleCaches(names, CACHE).map((name) => caches.delete(name))))
            .then(() => worker.clients.claim()),
    );
});

/**
 * Pages come from the network while it answers, so a new version shows at once, and the answer refreshes the copy
 * kept for offline. Offline, or when the network is too slow, the kept copy answers. An address that is not a page
 * is never kept; offline it gets home, where the app sends it anyway.
 */
async function page(event: FetchEvent, key: string, keep: boolean): Promise<Response> {
    const cache = await caches.open(CACHE);
    const fresh = fetch(event.request).then(async (response) => {
        if (keep && response.ok && response.type === 'basic') await cache.put(key, await plain(response.clone()));
        return response;
    });
    // An answer that comes after the kept copy was served still refreshes it.
    event.waitUntil(fresh.catch(() => {}));
    const late = new Promise<null>((resolve) => setTimeout(() => resolve(null), PAGE_WAIT_MS));
    const first = await Promise.race([fresh.catch(() => null), late]);
    if (first) return first;
    return (await cache.match(key)) ?? fresh;
}

/** Hashed files never change under the same name: the cache answers, and a file it lacks is kept when it loads. */
async function file(request: Request, path: string): Promise<Response> {
    const cache = await caches.open(CACHE);
    const kept = await cache.match(path);
    if (kept) return kept;
    const response = await fetch(request);
    if (isAsset(response) && isImmutable(path)) await cache.put(path, response.clone());
    return response;
}

worker.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    // Only this site's own files: the chain and price answers always come from the network, never from here.
    if (url.origin !== worker.location.origin) return;
    if (request.mode === 'navigate') {
        const key = pageKey(url.pathname, PAGES);
        event.respondWith(page(event, key ?? '/', key !== null));
        return;
    }
    if (url.search !== '') return;
    if (isImmutable(url.pathname) || FILES.includes(url.pathname)) {
        event.respondWith(file(request, url.pathname));
    }
});

/** A page lists what it loaded before this worker took it over, such as the 3D library, so offline it is still there. */
worker.addEventListener('message', (event) => {
    const data = event.data as { keep?: unknown } | null;
    const paths = keepable(data?.keep, worker.location.origin);
    if (paths.length === 0) return;
    event.waitUntil(
        caches
            .open(CACHE)
            .then((cache) =>
                Promise.all(
                    paths.map(async (path) => {
                        if (await cache.match(path)) return;
                        const response = await fetch(path);
                        if (isAsset(response)) await cache.put(path, response);
                    }),
                ),
            )
            .catch(() => {}),
    );
});
