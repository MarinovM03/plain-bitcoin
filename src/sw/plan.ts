/** Every cache this site makes starts with this, so an update can find and clear the old ones. */
export const CACHE_PREFIX = 'plain-bitcoin-';

/**
 * Built files the worker stores on install: the pages, the app's code and styles, fonts and icons. Left out: the
 * 3D library and scenes (large, only for devices that run them, cached when they load), link-preview images, the
 * worker itself and host config.
 */
export function precacheFiles(files: readonly string[]): string[] {
    return files
        .map((file) => file.replaceAll('\\', '/').replace(/^\/+/, ''))
        .filter(
            (file) =>
                !/^(sw\.js|_headers|robots\.txt|og\.png)$/.test(file) &&
                !file.startsWith('og/') &&
                !file.startsWith('.well-known/') &&
                !/^assets\/hero-/.test(file) &&
                !file.endsWith('.map') &&
                !/(^|\/)index\.html$/.test(file),
        )
        .map((file) => `/${file}`)
        .sort();
}

/** Each page's address, as the cache keys it: `/` for home, `/miner` and so on. */
export function pageAddresses(routes: readonly string[]): string[] {
    return ['/', ...routes.map((route) => `/${route}`)];
}

/** The cached page for an address, ignoring a trailing slash; null for anything that is not a page. */
export function pageKey(pathname: string, pages: readonly string[]): string | null {
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    return pages.includes(path) ? path : null;
}

/** Built code, styles and fonts never change under the same name, so they can be kept as soon as they load. */
export function isImmutable(pathname: string): boolean {
    return /^\/(assets|fonts)\//.test(pathname);
}

/**
 * Whether an answer is the file it was asked for. A host can answer a file it no longer has with the home page, and
 * that must never be kept under the name of a script, a style or a font.
 */
export function isAsset(response: Pick<Response, 'ok' | 'headers'>): boolean {
    return response.ok && !/text\/html/i.test(response.headers.get('content-type') ?? '');
}

/** At most this many files are taken from one page's list of what it loaded. */
const KEEP_LIMIT = 200;

/**
 * What a page loaded before the worker took it over, from its own list: only this site's hashed files, as paths.
 * Anything else in the list is ignored.
 */
export function keepable(urls: unknown, origin: string): string[] {
    if (!Array.isArray(urls)) return [];
    const paths = new Set<string>();
    for (const entry of urls.slice(0, KEEP_LIMIT)) {
        if (typeof entry !== 'string') continue;
        try {
            const url = new URL(entry);
            if (url.origin === origin && url.search === '' && isImmutable(url.pathname)) paths.add(url.pathname);
        } catch {}
    }
    return [...paths];
}

export function staleCaches(names: readonly string[], current: string): string[] {
    return names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== current);
}
