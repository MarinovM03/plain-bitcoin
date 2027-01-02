import { expect, type Page, test } from '@playwright/test';
import { FEES, TOOLS } from '../src/ui/copy.ts';
import { FEES_TEXT } from '../src/ui/copy-fees.ts';
import { realProblems } from './console.ts';
import { FAKE_FEES, fakeHeightApi } from './height-api.ts';
import { fakePriceApi, LIVE_PRICE } from './price-api.ts';

function watch(page: Page) {
    const problems: string[] = [];
    const external: string[] = [];
    page.on('console', (message) => {
        if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
    });
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.hostname !== 'localhost') external.push(`${url.hostname}${url.pathname}`);
    });
    return { problems, external };
}

const dollars = (sats: number) => `$${((sats / 1e8) * LIVE_PRICE.usd).toFixed(2)}`;

test('prices a usual SegWit payment at every wait from the live rates, asking only mempool.space', async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
    const { problems, external } = watch(page);
    await page.goto('/fees?hero=still');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS.fees.name);
    const next = Math.ceil(FAKE_FEES.fastestFee * 141);
    await expect(page.locator('#tool-result-figure')).toHaveText(dollars(next));
    await expect(page.locator('#tool-result')).toHaveText(
        FEES_TEXT.headline(FEES.types.segwit, String(next), dollars(next)),
    );
    await expect(page.locator('#fees-noRush')).toHaveText(`1 sat/vB · ${dollars(141)} · 141 sats`);
    await expect(page.locator('#picture-plot > svg.gauge-svg')).toHaveCount(1);
    await expect(page.locator('.share-bar [data-share="print"]')).toBeEnabled();
    await expect(page.locator('#tool-source')).toContainText('Fee rates: mempool.space');
    expect(external.every((host) => host.startsWith('mempool.space/'))).toBe(true);
    expect(external).toContain('mempool.space/api/v1/fees/precise');
    expect(realProblems(problems)).toEqual([]);
});

test('the wallet type, pieces spent and addresses paid change the size and the cost', async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
    await page.goto('/fees?hero=still');
    await expect(page.locator('#tool-result-detail')).toContainText('about 141 virtual bytes');
    await page.locator('label', { hasText: FEES.types.legacy }).click();
    await expect(page.locator('#tool-result-detail')).toContainText('about 226 virtual bytes');
    await page.locator('label', { hasText: FEES.types.taproot }).click();
    await page.locator('#fees-inputs').fill('3');
    await expect(page.locator('#tool-result-detail')).toContainText('about 269 virtual bytes');
    await page.locator('#fees-outputs').fill('1');
    await expect(page.locator('#tool-result-detail')).toContainText('about 226 virtual bytes');
});

test('the count buttons step by one, stop at 1, and tidy what is typed', async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
    await page.goto('/fees?hero=still');
    const pieces = page.locator('#fees-inputs');
    const detail = page.locator('#tool-result-detail');
    const less = page.getByRole('button', { name: FEES.less(FEES.inputs) });
    const more = page.getByRole('button', { name: FEES.more(FEES.inputs) });
    await expect(detail).toContainText('about 141 virtual bytes');
    await expect(less).toBeDisabled();
    await more.click();
    await expect(pieces).toHaveValue('2');
    await expect(detail).toContainText('about 209 virtual bytes');
    await less.click();
    await expect(pieces).toHaveValue('1');
    await expect(less).toBeDisabled();
    await page.getByRole('button', { name: FEES.less(FEES.outputs) }).click();
    await expect(detail).toContainText('about 110 virtual bytes');
    await pieces.fill('9999');
    await pieces.blur();
    await expect(pieces).toHaveValue('500');
    await expect(more).toBeDisabled();
    await pieces.fill('');
    await pieces.blur();
    await expect(pieces).toHaveValue('1');
});

test('a quiet network shows the lower rates for waiting, below 1 sat/vB', async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
    await page.route(/\/api\/v1\/fees\/precise$/, (route) =>
        route.fulfill({
            json: { fastestFee: 1, halfHourFee: 0.5, hourFee: 0.21, economyFee: 0.2, minimumFee: 0.1 },
            headers: { 'access-control-allow-origin': '*' },
        }),
    );
    await page.goto('/fees?hero=still');
    await expect(page.locator('#fees-next')).toContainText('1 sat/vB');
    await expect(page.locator('#fees-halfHour')).toHaveText(`0.5 sat/vB · ${dollars(71)} · 71 sats`);
    await expect(page.locator('#fees-hour')).toHaveText(`0.21 sat/vB · ${dollars(30)} · 30 sats`);
    await expect(page.locator('#fees-noRush')).toHaveText(`0.2 sat/vB · ${dollars(29)} · 29 sats`);
});

test('says so plainly when mempool.space cannot be reached, and shares nothing', async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
    await page.route(/\/api\/v1\/fees\/(precise|recommended)$/, (route) => route.abort('internetdisconnected'));
    await page.goto('/fees?hero=still');
    await expect(page.locator('#tool-result')).toHaveText(FEES_TEXT.failed);
    await expect(page.locator('#tool-result-figure')).toHaveText('—');
    await expect(page.locator('.share-bar [data-share="print"]')).toBeDisabled();
});
