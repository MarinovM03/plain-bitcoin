import { expect, type Page, test } from '@playwright/test';
import { DCA } from '../src/ui/copy.ts';
import { DCA_TEXT } from '../src/ui/copy-dca.ts';
import { realProblems } from './console.ts';
import { fakeHeightApi, isStatusFeed } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

async function openDca(page: Page, priceDown = false) {
    const problems: string[] = [];
    const external: string[] = [];
    await fakeHeightApi(page);
    await fakePriceApi(page, priceDown);
    page.on('console', (message) => {
        if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
    });
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('request', (request) => {
        const url = request.url();
        if (new URL(url).hostname !== 'localhost' && !isStatusFeed(url)) external.push(url);
    });
    await page.goto('/dca');
    await expect(page.locator('#dca-detail')).toBeVisible();
    return { problems, external };
}

const money = /\$[\d,]+/.source;

test('answers $50 a week since January 2020 at the live price, the lump sum in the table', async ({ page }) => {
    const { problems, external } = await openDca(page);
    await expect(page.locator('#tool-result')).toHaveText(
        new RegExp(`^\\$50 a week since Jan 2020 is worth ${money} today\\.$`),
    );
    await expect(page.locator('#tool-result-detail')).toHaveText(
        new RegExp(`^${money} put in over [\\d,]+ buys, buying [\\d.]+ BTC\\.$`),
    );
    await expect(page.locator('#tool-result-label')).toHaveText(/today = mempool\.space \d\d:\d\d UTC$/);
    await expect(page.locator('#dca-buys')).toHaveText(/^[\d,]+ buys, 1 Jan 2020 to \d{1,2} \w{3,4} \d{4}$/);
    await expect(page.locator('#dca-lump')).toHaveText(
        new RegExp(`^Worth ${money} today: [\\d.]+ BTC bought on 1 Jan 2020$`),
    );
    await expect(page.locator('#dca-notes')).toContainText(DCA_TEXT.feesNone);
    await expect(page.locator('#picture-plot .dca-chart__line--lump')).toHaveAttribute('points', '');
    await expect(page.locator('.picture__key-item--lump')).toBeHidden();
    await page.locator('#dca-compare').check();
    await expect(page.locator('#picture-plot .dca-chart__line--lump')).toHaveAttribute('points', /^[\d.]+,[\d.]+ /);
    await expect(page.locator('.picture__key-item--lump')).toBeVisible();
    await expect(page.locator('#picture-plot .dca-chart')).toHaveAttribute('aria-label', /One lump sum ends worth/);
    await expect(page.locator('#picture-plot .dca-chart')).toHaveAttribute('aria-label', /^Line chart\./);
    await expect(page.locator('#picture-plot .g-end')).toHaveText(
        (await page.locator('#tool-result-figure').textContent()) ?? '',
    );
    await expect(page.locator('#tool-source')).toContainText('Coin Metrics reference price, daily closes to');
    await expect(page.locator('#tool-result-status')).toHaveText(/^\$50 a week since Jan 2020/);
    expect(external).toEqual([]);
    expect(realProblems(problems)).toEqual([]);
});

test('with no live price the answer is valued at the last bundled close, and says so', async ({ page }) => {
    await openDca(page, true);
    await expect(page.locator('#tool-result-label')).toHaveText(/today = close, \d{1,2} \w+ \d{4}$/);
    await expect(page.locator('#picture-plot .g-end')).toHaveText(
        (await page.locator('#tool-result-figure').textContent()) ?? '',
    );
});

test('presets, cadence and currency recompute, and the start month is kept', async ({ page }) => {
    await openDca(page);
    await page.locator('[data-preset="fiveYears"]').click();
    await expect(page.locator('[data-preset="fiveYears"]')).toHaveAttribute('aria-pressed', 'true');
    const month = await page.locator('#dca-start-month').inputValue();
    const year = await page.locator('#dca-start-year').inputValue();
    await page.locator('#dca-often').selectOption('monthly');
    await expect(page.locator('#tool-result')).toHaveText(/^\$50 a month since /);
    await expect(page.locator('#dca-buys')).toHaveText(/^6[01] buys, /);
    await page.locator('label', { hasText: '£ GBP' }).click();
    await expect(page.locator('#tool-result')).toHaveText(/^£50 a month since /);
    await expect(page.locator('#dca-start-month')).toHaveValue(month);
    await expect(page.locator('#dca-start-year')).toHaveValue(year);
});

test('a fee comes off every buy, and an impossible fee says so', async ({ page }) => {
    await openDca(page);
    const before = await page.locator('#dca-bought').textContent();
    await page.getByLabel(DCA.fee).fill('1.5');
    await expect(page.locator('#dca-notes')).toContainText(/^Includes a 1\.5% fee on each buy, \$[\d,]+ in total\./);
    expect(await page.locator('#dca-bought').textContent()).not.toBe(before);
    await page.getByLabel(DCA.fee).fill('100');
    await expect(page.locator('#tool-result')).toHaveText(DCA_TEXT.badFee);
    await expect(page.locator('#dca-detail')).toBeHidden();
    await expect(page.locator('[data-share="print"]')).toBeDisabled();
});

test('an amount that would buy more bitcoin than exists says so, and clears the old answer and chart', async ({
    page,
}) => {
    const { problems } = await openDca(page);
    await page.locator('#dca-amount').fill('9,999,999,999');
    await expect(page.locator('#tool-result')).toHaveText(DCA_TEXT.tooBig);
    await expect(page.locator('#tool-result-figure')).toHaveText('—');
    await expect(page.locator('#picture-plot .dca-chart')).toHaveClass(/dca-chart--empty/);
    await page.locator('#dca-amount').fill('50');
    await expect(page.locator('#tool-result')).toHaveText(/^\$50 a week since Jan 2020/);
    expect(realProblems(problems)).toEqual([]);
});

test('a start before the prices begin moves to the first close and says so', async ({ page }) => {
    await openDca(page);
    await page.locator('#dca-start-year').selectOption('2010');
    await page.locator('#dca-start-month').selectOption('7');
    await expect(page.locator('#tool-result')).toHaveText(/ since Jul 2010 is worth /);
    await expect(page.locator('#dca-notes')).toContainText(
        'Prices start on 18 July 2010, so the first buy is that day.',
    );
    await expect(page.locator('#dca-buys')).toHaveText(/, 18 Jul 2010 to /);
});

test('recomputes within a frame', async ({ page }) => {
    await openDca(page);
    await page.locator('#dca-start-year').selectOption('2010');
    const ms = await page.evaluate(() => {
        const input = document.querySelector<HTMLInputElement>('#dca-amount');
        if (!input) return Number.POSITIVE_INFINITY;
        const start = performance.now();
        input.value = '75';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return performance.now() - start;
    });
    await expect(page.locator('#tool-result')).toHaveText(/^\$75 a week since /);
    expect(ms).toBeLessThan(16);
});
