import { expect, type Page, test } from '@playwright/test';
import { TOOL_IDS } from '../src/tools/index.ts';
import { HOME, TOOLS } from '../src/ui/copy.ts';
import { GAUGE } from '../src/ui/copy-table.ts';
import { FAKE_HEIGHT, fakeHeightApi } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

const MACHINES = ['miner', 'tx', 'halving', 'left', 'convert'];

test.beforeEach(async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
});

const drawing = (page: Page) => page.locator('.machine__stage .drawn > svg.gauge-svg');

test('without 3D every machine page draws its numbers flat, never an empty box', async ({ page }) => {
    for (const route of MACHINES) {
        await page.goto(`/${route}?hero=still`);
        await expect(drawing(page), route).toBeVisible();
        const box = await page.locator('.machine__stage').boundingBox();
        const svg = await drawing(page).boundingBox();
        expect(svg && box && svg.width > box.width / 2 && svg.height > box.height / 2, route).toBeTruthy();
        expect(await drawing(page).locator('rect').count(), route).toBeGreaterThan(1);
    }
});

test('without 3D every tile on home has a drawing', async ({ page }) => {
    await page.goto('/?hero=still');
    for (const id of TOOL_IDS) {
        const tile = page.locator(`[data-tool="${id}"]`);
        await tile.scrollIntoViewIfNeeded();
        await expect(tile.locator('.tile__scene > svg.gauge-svg'), id).toBeVisible();
        await expect(tile.getByText(GAUGE.waiting), id).toHaveCount(0);
    }
});

test('a drawing follows the page: dragging through the halvings moves its stairs', async ({ page }) => {
    await page.goto('/halving?hero=still');
    await expect(drawing(page)).toContainText('3.125 BTC a block now');
    await page.locator('#halving-scrub').fill('0');
    await expect(drawing(page)).toContainText('50 BTC a block now');
});

test('with Save-Data the drawings show and the 3D library is never downloaded', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
    const heavy: string[] = [];
    page.on('request', (request) => {
        if (/\/assets\/hero-/.test(request.url())) heavy.push(request.url());
    });
    await page.goto('/miner');
    await expect(drawing(page)).toBeVisible();
    await page.goto('/');
    await expect(page.locator('[data-tool="miner"] svg.gauge-svg')).toBeVisible();
    await page.waitForTimeout(500);
    expect(heavy).toEqual([]);
});

test('a scene whose file does not load leaves the drawing in its place', async ({ page }) => {
    await page.route(/\/assets\/hero-scene-wall/, (route) => route.abort());
    await page.goto('/left?hero=scene');
    await expect(drawing(page)).toBeVisible({ timeout: 15_000 });
});

test('with no answer from the network, tiles that need one say they wait for it', async ({ page }) => {
    await page.route(/^https:/, (route) => route.abort());
    await page.goto('/?hero=still');
    for (const id of ['fees', 'tx', 'block'])
        await expect(page.locator(`[data-tool="${id}"] .tile__scene`)).toContainText(GAUGE.waiting);
    await expect(page.locator('[data-tool="left"] svg.gauge-svg')).toBeVisible();
});

test('a fee read for an earlier block goes when the next read fails, and comes back with a good one', async ({
    page,
}) => {
    const chain = await fakeHeightApi(page);
    let down = false;
    await page.route(/\/api\/v1\/fees\//, (route) => (down ? route.abort() : route.fallback()));
    await page.clock.install();
    await page.goto('/?hero=still');
    const fee = page.locator('[data-now="fees"]');
    await expect(fee).toHaveAttribute('data-roll', /^\$/);
    down = true;
    chain.height = FAKE_HEIGHT + 1;
    await page.clock.runFor(46_000);
    await expect(fee).toHaveAttribute('data-roll', HOME.pending);
    await expect(page.locator('[data-fact="tx"]')).toHaveAttribute('data-roll', HOME.pending);
    down = false;
    chain.height = FAKE_HEIGHT + 2;
    await page.clock.runFor(46_000);
    await expect(fee).toHaveAttribute('data-roll', /^\$/);
});

test('a price that stopped updating is not called live on the converter', async ({ page }) => {
    const prices = await fakePriceApi(page);
    await page.clock.install();
    await page.goto('/convert?hero=still');
    const label = page.locator('#tool-result-label');
    await page.clock.runFor(1_000);
    await expect(label).toContainText('live price');
    prices.down = true;
    for (let minute = 0; minute < 7; minute += 1) {
        const asked = prices.calls.length;
        await page.clock.runFor(61_000);
        await expect.poll(() => prices.calls.length).toBeGreaterThan(asked);
    }
    await expect(label).not.toContainText('live price');
    await expect(label).toContainText('not updating');
});

test('when a new version has replaced the code of a page, opening it loads the page in full, once', async ({
    page,
    browserName,
}) => {
    await page.goto('/?hero=still');
    let gone = 0;
    await page.route(/\/assets\/tool-dca-/, (route) => {
        gone += 1;
        return gone === 1 ? route.fulfill({ status: 404, body: '' }) : route.continue();
    });
    let loads = 0;
    page.on('request', (request) => {
        if (request.isNavigationRequest() && new URL(request.url()).pathname === '/dca') loads += 1;
    });
    await page.locator('.tile__link[data-tool="dca"]').click();
    await expect.poll(() => loads).toBe(1);
    await expect(page.locator('h1')).toHaveText(TOOLS.dca.name);
    // WebKit remembers the failed file by name; a real new version has a new name.
    if (browserName !== 'webkit') await expect(page.locator('main')).toHaveAttribute('data-ready', 'dca');
    await page.waitForTimeout(1_000);
    expect(loads).toBe(1);
});
