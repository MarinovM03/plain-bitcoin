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

export function staleCaches(names: readonly string[], current: string): string[] {
    return names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== current);
}
