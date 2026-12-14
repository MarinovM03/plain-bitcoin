import { expect, type Page, test } from '@playwright/test';
import { POWER, SHARE } from '../src/ui/copy.ts';
import { POWER_TEXT } from '../src/ui/copy-power.ts';
import { realProblems } from './console.ts';
import { fakeHeightApi, isStatusFeed } from './height-api.ts';
import { postcardName, readPng } from './png.ts';
import { fakePriceApi } from './price-api.ts';

async function openPower(page: Page) {
    const requests: string[] = [];
    const problems: string[] = [];
    await fakeHeightApi(page);
    await fakePriceApi(page);
    page.on('request', (request) => {
        if (isStatusFeed(request.url())) return;
        if (new URL(request.url()).hostname !== 'localhost') requests.push(request.url());
        if (request.resourceType() === 'fetch' || request.resourceType() === 'xhr') requests.push(request.url());
    });
    page.on('console', (message) => {
        if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
    });
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto('/power');
    await expect(page.locator('#power-detail')).toBeVisible();
    return { requests, problems };
}

test('answers the default question at once, and values the bitcoin at the live price', async ({ page }) => {
    const { requests, problems } = await openPower(page);
    await expect(page.locator('#tool-result')).toHaveText(/^\$1,000 in January 2015 is worth \$[\d,]+ today\.$/);
    await expect(page.locator('#tool-result-detail')).toHaveText(
        /^As bitcoin, it would be \$[\d,]+ today \([\d.]+ BTC\)\.$/,
    );
    await expect(page.locator('#tool-result-label')).toHaveText(
        /today = CPI \w{3,4} \d{4}, mempool\.space \d\d:\d\d UTC$/,
    );
    await expect(page.locator('#tool-source')).toContainText('US Bureau of Labor Statistics');
    await expect(page.locator('#tool-source')).toContainText("today's bitcoin value at the mempool.space price");
    await expect(page.getByText(POWER.caution)).toHaveCount(1);
    await expect(page.locator('#tool-result-status')).toHaveText(/^\$1,000 in January 2015/);
    expect(requests).toEqual([]);
    expect(realProblems(problems)).toEqual([]);
});

test('switching currency keeps the start month', async ({ page }) => {
    await openPower(page);
    await page.locator('[data-preset="fiveYears"]').click();
    const month = await page.locator('#power-when-month').inputValue();
    const year = await page.locator('#power-when-year').inputValue();
    await page.locator('label', { hasText: '£ GBP' }).click();
    await expect(page.locator('#tool-result')).toHaveText(/^£1,000 in /);
    await expect(page.locator('#power-when-month')).toHaveValue(month);
    await expect(page.locator('#power-when-year')).toHaveValue(year);
    await expect(page.locator('[data-preset="fiveYears"]')).toHaveAttribute('aria-pressed', 'true');
});

test('the worst month to start shows bitcoin worth less than the cash put in', async ({ page }) => {
    await openPower(page);
    await page.locator('[data-preset="worst"]').click();
    await expect(page.locator('[data-preset="worst"]')).toHaveAttribute('aria-pressed', 'true');
    const value = await page.locator('#power-btc-value').textContent();
    expect(Number(value?.replace(/[^\d.]/g, ''))).toBeLessThan(1000);
    await expect(page.locator('#power-path')).toContainText('below $1,000');
});

test('an empty amount or a CPI gap clears the answer and disables sharing', async ({ page }) => {
    await openPower(page);
    await page.getByLabel('Amount', { exact: true }).fill('');
    await expect(page.locator('#tool-result')).toHaveText(POWER_TEXT.empty);
    await expect(page.locator('[data-share="print"]')).toBeDisabled();
    await page.getByLabel('Amount', { exact: true }).fill('1000');
    await page.locator('label', { hasText: '$ USD' }).click();
    await page.locator('#power-when-year').selectOption('2025');
    await page.locator('#power-when-month').selectOption('10');
    await expect(page.locator('#tool-result')).toHaveText(POWER_TEXT.noCpi('October 2025', 'USD'));
    await expect(page.locator('#power-detail')).toBeHidden();
});

test('Download saves the wide postcard as a 2400 x 1256 PNG, with nothing sent', async ({ page }) => {
    const { requests } = await openPower(page);
    const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('[data-share="download"]').click(),
    ]);
    expect(download.suggestedFilename()).toMatch(postcardName('power'));
    const file = test.info().outputPath('postcard.png');
    await download.saveAs(file);
    const png = readPng(file);
    expect([png.width, png.height]).toEqual([2400, 1256]);
    await expect(page.locator('#tool-result-status')).toHaveText(SHARE.downloaded);
    expect(requests).toEqual([]);
});

test('Share in the print tray hands the PNG and the compose text to Web Share when it can', async ({ page }) => {
    await openPower(page);
    await page.evaluate(() => {
        const win = window as unknown as { shared: unknown };
        win.shared = null;
        navigator.canShare = (data?: ShareData) => Boolean(data?.files?.length);
        navigator.share = async (data?: ShareData) => {
            win.shared = { name: data?.files?.[0]?.name, type: data?.files?.[0]?.type, text: data?.text };
        };
    });
    await page.locator('[data-share="print"]').click();
    const share = page.locator('.tray [data-tray="share"]');
    await expect(share).toBeVisible();
    await share.click();
    const shared = await page.waitForFunction(() => (window as unknown as { shared: unknown }).shared);
    expect(await shared.jsonValue()).toEqual({
        name: expect.stringMatching(postcardName('power')),
        type: 'image/png',
        text: expect.stringMatching(/^\$1,000 in January 2015 is worth .+ plainbitcoin\.org\/power via @PlainBTC$/),
    });
});

test('Copy image puts the postcard PNG on the clipboard', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Clipboard permission is Chromium only');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openPower(page);
    await page.locator('[data-share="print"]').click();
    await page.locator('.tray [data-tray="copy"]').click();
    await expect(page.locator('.tray__status')).toHaveText(SHARE.copied);
    const types = await page.evaluate(async () => (await navigator.clipboard.read()).flatMap((item) => item.types));
    expect(types).toContain('image/png');
});
