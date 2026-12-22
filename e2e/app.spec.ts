import { expect, type Page, test } from '@playwright/test';
import { SITE_NAME, TOOLS } from '../src/ui/copy.ts';
import { realProblems } from './console.ts';
import { fakeHeightApi } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

test.use({ serviceWorkers: 'allow' });

test.beforeEach(async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'The test browsers run service workers in Chromium only');
    await fakeHeightApi(page);
    await fakePriceApi(page);
});

/** Opens home and waits until the worker has stored this build and answers for the page. */
async function installed(page: Page): Promise<void> {
    await page.goto('/?hero=still');
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 20_000 });
    await page.waitForFunction(
        async () => {
            const names = await caches.keys();
            const name = names.find((entry) => entry.startsWith('plain-bitcoin-'));
            if (!name) return false;
            const cache = await caches.open(name);
            return (await cache.match('/block')) !== undefined && (await cache.match('/')) !== undefined;
        },
        null,
        { timeout: 20_000 },
    );
}

async function cachedUrls(page: Page): Promise<string[]> {
    return page.evaluate(async () => {
        const urls: string[] = [];
        for (const name of await caches.keys()) {
            if (!name.startsWith('plain-bitcoin-')) continue;
            for (const request of await (await caches.open(name)).keys()) urls.push(request.url);
        }
        return urls;
    });
}

test('installs as an app: a manifest with the name and icons, and a worker that takes the page', async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text());
    });
    await installed(page);
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
    const manifest = await page.evaluate(async () => (await fetch('/manifest.webmanifest')).json());
    expect(manifest).toMatchObject({ name: SITE_NAME, start_url: '/', display: 'standalone' });
    expect(manifest.icons.map((icon: { purpose: string }) => icon.purpose)).toContain('maskable');
    for (const src of [...manifest.icons.map((icon: { src: string }) => icon.src), '/icons/apple-touch-icon.png']) {
        const response = await page.request.get(src);
        expect(response.ok(), src).toBe(true);
        expect(response.headers()['content-type']).toBe('image/png');
    }
    expect(realProblems(problems)).toEqual([]);
});

test('offline, home and a tool still open from what the worker kept', async ({ page, context }) => {
    await installed(page);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.gallery__grid').first()).toBeVisible();
    await expect(page.locator('#status')).toHaveAttribute('data-state', 'estimate');
    await page.goto('/difficulty');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS.difficulty.name);
    await expect(page.locator('#tool-result-figure')).toHaveText(/ blocks? to the next change$/);
    await page.goto('/convert?hero=still');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS.convert.name);
    await expect(page.locator('#tool-result-figure')).not.toHaveText('');
});

test('keeps only this site’s own files, never an answer from the chain or price APIs', async ({ page }) => {
    await installed(page);
    await page.goto('/block');
    await expect(page.locator('#tool-result')).toContainText('found');
    const origin = new URL(page.url()).origin;
    const urls = await cachedUrls(page);
    expect(urls.length).toBeGreaterThan(20);
    for (const url of urls) {
        expect(new URL(url).origin, url).toBe(origin);
        expect(url).not.toMatch(/\/api\//);
    }
    expect(urls.some((url) => /\/og\//.test(url))).toBe(false);
});

test('keeps the code a first visit loaded before the worker took over, such as the 3D library', async ({ page }) => {
    await installed(page);
    const loaded = await page.evaluate(() =>
        performance
            .getEntriesByType('resource')
            .map((entry) => new URL(entry.name))
            .filter((url) => url.origin === location.origin && /^\/assets\/hero-/.test(url.pathname))
            .map((url) => url.pathname),
    );
    test.skip(loaded.length === 0, 'This browser did not load the 3D library');
    await expect
        .poll(async () => (await cachedUrls(page)).map((url) => new URL(url).pathname))
        .toEqual(expect.arrayContaining(loaded));
});

test('never keeps the home page a host answers in place of a file that is gone', async ({ page, context }) => {
    await installed(page);
    await context.route('**/assets/gone-00000000.js', (route) =>
        route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html>' }),
    );
    await page.evaluate(() => fetch('/assets/gone-00000000.js').then((response) => response.text()));
    await page.waitForTimeout(300);
    expect((await cachedUrls(page)).filter((url) => url.includes('gone-'))).toEqual([]);
});

test('a new version clears the caches an old one left, and leaves other caches alone', async ({ page }) => {
    await page.addInitScript(() => {
        void caches.open('plain-bitcoin-old').then((cache) => cache.put('/old', new Response('old')));
        void caches.open('someone-else').then((cache) => cache.put('/theirs', new Response('theirs')));
    });
    await installed(page);
    await expect
        .poll(() => page.evaluate(async () => (await caches.keys()).sort()))
        .toEqual([expect.stringMatching(/^plain-bitcoin-[0-9a-f]{12}$/), 'someone-else']);
});
