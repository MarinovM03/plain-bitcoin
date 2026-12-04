import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { expect, test } from '@playwright/test';
import { TOOL_IDS } from '../src/tools/index.ts';
import { ADDRESS } from '../src/ui/copy.ts';
import { COMPARE } from '../src/ui/copy-compare.ts';
import { POLICY_NAME } from '../src/util/trusted.ts';
import { realProblems } from './console.ts';
import { fakeDayBlockApi } from './day-block-api.ts';
import { fakeHeaderApi, fakeHeightApi } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

const API_ORIGINS = ['https://mempool.space', 'https://blockstream.info', 'https://api.coingecko.com'];
const SEGWIT = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';
const TYPES: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.woff2': 'font/woff2',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.txt': 'text/plain; charset=utf-8',
};

function headerRules(): Map<string, string> {
    const text = readFileSync('dist/_headers', 'utf8');
    const block = text.split(/\n(?=\/)/)[0] ?? '';
    const rules = new Map<string, string>();
    for (const line of block.split('\n').slice(1)) {
        const at = line.indexOf(':');
        if (at > 0) rules.set(line.slice(0, at).trim(), line.slice(at + 1).trim());
    }
    return rules;
}

// vite preview sends none of dist/_headers, so this serves dist the way the host will.
function serveWithHeaders(): Promise<{ server: Server; origin: string }> {
    const headers = Object.fromEntries(headerRules());
    const server = createServer((request, response) => {
        let path = join('dist', decodeURIComponent(new URL(request.url ?? '/', 'http://host').pathname));
        if (!existsSync(path) || statSync(path).isDirectory()) path = join('dist', 'index.html');
        response.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' });
        response.end(readFileSync(path));
    });
    return new Promise((resolve) =>
        server.listen(0, () =>
            resolve({ server, origin: `http://localhost:${(server.address() as AddressInfo).port}` }),
        ),
    );
}

test.beforeEach(() => {
    test.skip(test.info().project.name !== 'phone', 'Reads build files; one Chromium project is enough.');
});

test('the deploy headers carry the page CSP plus framing and the other locks', async ({ page }) => {
    await page.goto('/');
    const meta = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    const rules = headerRules();
    expect(rules.get('Content-Security-Policy')).toBe(`${meta}; frame-ancestors 'none'`);
    expect(rules.get('X-Frame-Options')).toBe('DENY');
    expect(rules.get('X-Content-Type-Options')).toBe('nosniff');
    expect(rules.get('Referrer-Policy')).toBe('no-referrer');
    expect(rules.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
    expect(rules.get('Cross-Origin-Embedder-Policy')).toBe('require-corp');
    expect(rules.get('Cross-Origin-Resource-Policy')).toBe('same-origin');
    expect(rules.get('Strict-Transport-Security')).toMatch(/^max-age=31536000/);
    const allowed = (rules.get('Permissions-Policy') ?? '').split(', ').filter((rule) => !rule.endsWith('=()'));
    expect(allowed).toEqual(['clipboard-read=(self)', 'clipboard-write=(self)']);
});

test('security.txt names a contact and expires within a year, and is served as plain text', async ({ page }) => {
    const { server, origin } = await serveWithHeaders();
    try {
        const response = await page.request.get(`${origin}/.well-known/security.txt`);
        expect(response.headers()['content-type']).toMatch(/^text\/plain/);
        const text = await response.text();
        expect(text).toMatch(/^Contact: https:\/\/x\.com\/PlainBTC$/m);
        const expires = Date.parse(/^Expires: (.+)$/m.exec(text)?.[1] ?? '');
        expect(expires - Date.now()).toBeGreaterThan(0);
        expect(expires - Date.now()).toBeLessThan(365 * 86_400_000);
    } finally {
        server.close();
    }
});

test('the browser never keeps an old service worker or manifest, so each deploy reaches installed apps', () => {
    const blocks = readFileSync('dist/_headers', 'utf8').split(/\n(?=\/)/);
    const rules = (path: string) => blocks.find((block) => block.startsWith(`${path}\n`)) ?? '';
    expect(rules('/sw.js')).toContain('Cache-Control: no-cache');
    expect(rules('/manifest.webmanifest')).toContain('Cache-Control: no-cache');
    expect(rules('/manifest.webmanifest')).toContain('Content-Type: application/manifest+json');
});

test('the CSP allows exactly the three keyless APIs and nothing inline', async ({ page }) => {
    await page.goto('/');
    const csp = (await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')) ?? '';
    const directives = new Map(csp.split('; ').map((rule) => [rule.split(' ')[0], rule.split(' ').slice(1)]));
    expect(directives.get('connect-src')).toEqual(["'self'", ...API_ORIGINS]);
    for (const name of ['default-src', 'script-src', 'style-src', 'font-src', 'worker-src', 'manifest-src']) {
        expect(directives.get(name)).toEqual(["'self'"]);
    }
    expect(directives.get('object-src')).toEqual(["'none'"]);
    expect(directives.get('frame-src')).toEqual(["'none'"]);
    expect(directives.get('require-trusted-types-for')).toEqual(["'script'"]);
    expect(directives.get('trusted-types')).toEqual([POLICY_NAME]);
    expect(csp).not.toMatch(/unsafe-|\*|http:/);
});

test('served with its headers, every route runs clean and the site refuses to be framed', async ({ page }) => {
    const { server, origin } = await serveWithHeaders();
    try {
        await fakeHeightApi(page);
        await fakePriceApi(page);
        const problems: string[] = [];
        page.on('console', (message) => {
            if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
        });
        page.on('pageerror', (error) => problems.push(error.message));
        await fakeHeaderApi(page);
        await fakeDayBlockApi(page);
        for (const route of ['?hero=scene', ...TOOL_IDS]) {
            await page.goto(`${origin}/${route}`);
            await expect(page.locator('h1').first()).toBeVisible();
        }
        expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true);
        const rawHtml = await page.evaluate(() => {
            try {
                document.createElement('div').innerHTML = '<b>x</b>';
                return 'written';
            } catch (error) {
                return (error as Error).name;
            }
        });
        expect(rawHtml).toBe('TypeError');
        problems.length = 0;

        await page.goto(`${origin}/miner`);
        await page.locator('#miner-run').click();
        await expect(page.locator('#miner-best')).toHaveAttribute('data-roll', /^\d+$/);
        await page.locator('#miner-run').click();
        await page.goto(`${origin}/power`);
        await page.locator('[data-share="print"]').click();
        await expect(page.locator('.tray')).toBeVisible();
        await page.goto(`${origin}/address`);
        await page.getByLabel(ADDRESS.field).fill(SEGWIT);
        await page.getByLabel(COMPARE.field).fill(SEGWIT);
        await expect(page.locator('#compare-result')).toHaveAttribute('data-state', 'same');
        await page.goto(`${origin}/road`);
        await page.locator('[data-day="2009-01-03"]').click();
        await expect(page.locator('#road-around-cards .road-card').first()).toBeVisible();
        await page.waitForTimeout(500);
        expect(realProblems(problems)).toEqual([]);

        await page.goto('about:blank');
        await page.setContent(`<iframe src="${origin}/" title="framed"></iframe>`);
        await page.waitForTimeout(1000);
        expect(await page.frames()[1]?.locator('h1').count()).toBe(0);
    } finally {
        server.close();
    }
});
