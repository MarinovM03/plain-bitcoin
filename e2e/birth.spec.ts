import { expect, type Page, test } from '@playwright/test';
import { BIRTH, TOOLS } from '../src/ui/copy.ts';
import { BIRTH_TEXT } from '../src/ui/copy-birth.ts';
import { formatWhole } from '../src/util/format.ts';
import { BIRTH_POOL, BIRTH_WORDS, birthHeight, birthTime, fakeBirthApi } from './birth-api.ts';
import { realProblems } from './console.ts';
import { fakeHeightApi, isStatusFeed } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

const clock = (seconds: number) => new Date(seconds * 1000).toISOString().slice(11, 16);

function watch(page: Page) {
    const external: string[] = [];
    const problems: string[] = [];
    page.on('request', (request) => {
        const url = request.url();
        if (new URL(url).hostname !== 'localhost' && !isStatusFeed(url)) external.push(url);
    });
    page.on('console', (message) => {
        if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
    });
    page.on('pageerror', (error) => problems.push(error.message));
    return { external, problems };
}

test.beforeEach(async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
});

async function open(page: Page) {
    await page.goto('/birth');
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'birth');
    await expect(page.locator('#tool-result')).toHaveText(BIRTH.empty);
}

test('finds the first block of a day, with its miner words, and sends only the day', async ({ page }) => {
    const calls = await fakeBirthApi(page);
    const { external, problems } = watch(page);
    await open(page);
    const find = page.getByRole('button', { name: BIRTH.find });
    await expect(find).toBeDisabled();
    await page.getByLabel(BIRTH.field).fill('2015-05-12');
    await expect(find).toBeEnabled();
    expect(external).toEqual([]);

    await find.click();
    const height = birthHeight('2015-05-12');
    await expect(page.locator('#tool-result-figure')).toHaveText(`${formatWhole(height)} ${BIRTH_TEXT.unit}`);
    await expect(page.locator('#tool-result')).toHaveText(
        BIRTH_TEXT.sameDay('12 May 2015', clock(birthTime(height)), BIRTH_POOL),
    );
    await expect(page.locator('#birth-message')).toContainText(BIRTH_WORDS);
    await expect(page.locator('.picture')).toHaveAttribute('data-summary', new RegExp(`height=${height};`));
    await expect(page.locator('#birth-numbers .stat').first()).toContainText(formatWhole(height));
    await expect(page.locator('[data-share="print"]')).toBeEnabled();
    await expect(page.locator('.privacy-line')).toHaveText(TOOLS.birth.privacy);
    expect(calls).toHaveLength(4);
    expect(calls[0]).toBe(
        `https://mempool.space/api/v1/mining/blocks/timestamp/${Date.parse('2015-05-12T00:00:00Z') / 1000 - 1}`,
    );
    expect(external).toEqual(calls);
    expect(realProblems(problems)).toEqual([]);
});

test('the first block sample shows the genesis headline, and a day before Bitcoin points to it', async ({ page }) => {
    await fakeBirthApi(page);
    await open(page);
    await page.getByRole('button', { name: BIRTH.samples[0].label }).click();
    await expect(page.locator('#tool-result')).toHaveText(BIRTH_TEXT.genesisDay('18:15'));
    await expect(page.locator('#birth-message')).toContainText('Chancellor on brink of second bailout for banks');
    await expect(page.locator('#tool-result-detail')).toContainText(BIRTH_TEXT.genesisCoins);

    await page.getByLabel(BIRTH.field).fill('1990-06-01');
    await expect(page.locator('#tool-result')).toHaveText(BIRTH.empty);
    await page.getByRole('button', { name: BIRTH.find }).click();
    await expect(page.locator('#tool-result')).toHaveText(BIRTH_TEXT.before('1 June 1990'));
});

test('a future day cannot be asked, and a failed answer says so', async ({ page }) => {
    await page.route(/^https:\/\/mempool\.space\/api\/v1\/mining\//, (route) => route.abort());
    await open(page);
    const field = page.getByLabel(BIRTH.field);
    await field.fill('2099-01-01');
    await expect(page.locator('#birth-status')).toHaveText(BIRTH_TEXT.future);
    await expect(page.getByRole('button', { name: BIRTH.find })).toBeDisabled();

    await field.fill('2015-05-12');
    await page.getByRole('button', { name: BIRTH.find }).click();
    await expect(page.locator('#birth-status')).toHaveText(BIRTH_TEXT.failed);
    await expect(page.locator('[data-share="print"]')).toBeDisabled();
});

test('a day the chain has not reached yet says there is no block yet', async ({ page }) => {
    await fakeBirthApi(page);
    await page.route(/^https:\/\/mempool\.space\/api\/v1\/blocks\/\d+$/, (route) =>
        route.fulfill({ json: [], headers: { 'access-control-allow-origin': '*' } }),
    );
    await open(page);
    await page.getByLabel(BIRTH.field).fill('2015-05-12');
    await page.getByRole('button', { name: BIRTH.find }).click();
    await expect(page.locator('#birth-status')).toHaveText(BIRTH_TEXT.noBlockYet);
});

test('home: the tile draws every era from the height alone and asks for no block', async ({ page }) => {
    const calls = await fakeBirthApi(page);
    await page.goto('/');
    await expect(page.locator('[data-chart="birth"] .gauge-birth')).toBeVisible();
    await expect(page.locator('[data-fact="birth"]')).toHaveText('Block 0');
    expect(calls).toEqual([]);
});
