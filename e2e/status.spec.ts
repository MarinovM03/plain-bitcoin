import { expect, type Page, test } from '@playwright/test';
import { HEIGHT_ANCHOR } from '../src/data/height.ts';
import { TOOL_IDS } from '../src/tools/index.ts';
import { STATUS, TOOLS } from '../src/ui/copy.ts';
import { formatWhole } from '../src/util/format.ts';
import { FAKE_HEIGHT, fakeHeightApi, isApiRequest } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

const ROUTES = ['', ...TOOL_IDS] as const;

function apiCalls(page: Page): string[] {
    const calls: string[] = [];
    page.on('request', (request) => {
        if (isApiRequest(request.url())) calls.push(request.url());
    });
    return calls;
}

const tipCalls = (calls: string[]) => calls.filter((url) => url.endsWith('/blocks/tip/height'));
const priceCalls = (calls: string[]) => calls.filter((url) => /\/v1\/prices$|coingecko/.test(url));

for (const route of ROUTES) {
    test(`#/${route} shows the live block and price with a source`, async ({ page }) => {
        await fakeHeightApi(page);
        await fakePriceApi(page);
        await page.goto(`/${route}?hero=still`);
        const status = page.getByRole('group', { name: STATUS.label });
        await expect(status.locator('#status-block')).toHaveText(STATUS.block(formatWhole(FAKE_HEIGHT)));
        await expect(status.locator('#status-usd')).toHaveText('$76,777');
        await expect(status.locator('#status-source')).toHaveText(/^mempool\.space \d\d:\d\d UTC$/);
        await expect(status).toHaveAttribute('data-state', 'live');
        await expect(status).toHaveAttribute('aria-live', 'off');
        await expect(status.locator('#status-age')).toHaveText('4 min since last block');
        await expect(status.locator('#status-source')).toHaveAttribute('href', 'https://mempool.space/');
    });
}

for (const route of ['left', 'convert', 'power', 'dca', 'address'] as const) {
    test(`#/${route} runs one price poller and one height poller`, async ({ page }) => {
        await fakeHeightApi(page);
        await fakePriceApi(page);
        const calls = apiCalls(page);
        await page.goto(`/${route}?hero=still`);
        await expect(page.locator('#status')).toHaveAttribute('data-state', 'live');
        await page.waitForTimeout(4000);
        expect(tipCalls(calls)).toHaveLength(1);
        expect(priceCalls(calls)).toHaveLength(1);
    });
}

test('moving between pages keeps the one poller each, with no fresh requests and the line still live', async ({
    page,
}) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
    const calls = apiCalls(page);
    await page.goto('/convert');
    await expect(page.locator('#status')).toHaveAttribute('data-state', 'live');
    await page.locator('.footer__link[href="/power"]').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS.power.name);
    const before = calls.length;
    await page.waitForTimeout(3000);
    expect(calls).toHaveLength(before);
    await expect(page.locator('#status')).toHaveAttribute('data-state', 'live');
    await expect(page.locator('#block-timer')).toHaveClass(/is-running/);
});

test('offline, the status falls back to the labelled estimate and last close', async ({ page }) => {
    await page.route(/^https:\/\//, (route) => route.abort('internetdisconnected'));
    await page.goto('/?hero=still#/');
    await expect(page.locator('#status-block')).toHaveText(new RegExp(`${STATUS.estimated.trim()}$`));
    await expect(page.locator('#status-source')).toHaveText(/^last close /);
    await expect(page.locator('#status')).toHaveAttribute('data-state', 'estimate');
});

test('the newest live block is kept, and offline the estimate counts on from it', async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
    await page.goto('/?hero=still');
    await expect(page.locator('#status')).toHaveAttribute('data-state', 'live');
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('plain-bitcoin:last-block') ?? 'null'));
    expect(kept).toMatchObject({ height: FAKE_HEIGHT });

    const later = { height: HEIGHT_ANCHOR.height + 1000, time: Math.floor(Date.now() / 1000) - 3630 };
    await page.evaluate((block) => localStorage.setItem('plain-bitcoin:last-block', JSON.stringify(block)), later);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.route(/^https:\/\//, (route) => route.abort('internetdisconnected'));
    await page.reload();
    await expect(page.locator('#status-block')).toHaveText(
        `${STATUS.block(formatWhole(later.height + 6))}${STATUS.estimated}`,
    );
    await expect(page.locator('#status')).toHaveAttribute('data-state', 'estimate');
});

test('back online, the line goes live at once instead of at the next poll', async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
    await page.addInitScript(() => {
        const state = window as unknown as { offline: boolean };
        state.offline = true;
        Object.defineProperty(Navigator.prototype, 'onLine', { get: () => !state.offline });
    });
    await page.goto('/?hero=still');
    await expect(page.locator('#status')).toHaveAttribute('data-state', 'estimate');
    // The first check runs after first paint and idle time (at most 2 s after load); let it find the page offline.
    await page.waitForTimeout(3_500);
    await page.evaluate(() => {
        (window as unknown as { offline: boolean }).offline = false;
        window.dispatchEvent(new Event('online'));
    });
    await expect(page.locator('#status')).toHaveAttribute('data-state', 'live', { timeout: 3_000 });
    await expect(page.locator('#status-source')).toHaveText(/^mempool\.space \d\d:\d\d UTC$/);
});

test('the status figures never wrap mid-number on a 360px phone', async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('/?hero=still#/');
    await expect(page.locator('#status')).toHaveAttribute('data-state', 'live');
    for (const id of ['#status-block', '#status-usd']) {
        const lines = await page.locator(id).evaluate((element) => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
        });
        expect(lines, id).toBe(1);
    }
});
