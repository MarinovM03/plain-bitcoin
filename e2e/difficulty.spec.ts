import { expect, type Page, test } from '@playwright/test';
import { TOOLS } from '../src/ui/copy.ts';
import { DIFFICULTY_TEXT } from '../src/ui/copy-difficulty.ts';
import { formatShortDay, formatWhole } from '../src/util/format.ts';
import { realProblems } from './console.ts';
import { FAKE_DIFFICULTY, FAKE_HEIGHT, fakeHeightApi } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

const NEXT = (Math.floor(FAKE_HEIGHT / 2016) + 1) * 2016;
const BLOCKS = NEXT - FAKE_HEIGHT;
const FOUND = 2016 - BLOCKS + 1;

function watch(page: Page) {
    const problems: string[] = [];
    page.on('console', (message) => {
        if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
    });
    page.on('pageerror', (error) => problems.push(error.message));
    return problems;
}

async function overflow(page: Page): Promise<number> {
    return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

test.beforeEach(async ({ page }) => {
    await fakePriceApi(page);
});

test('shows the estimated change, the blocks and the date to it, and why, from one request', async ({ page }) => {
    const chain = await fakeHeightApi(page);
    const problems = watch(page);
    await page.goto('/difficulty');

    await expect(page.locator('#tool-result-figure')).toHaveText(`−9.1% ${DIFFICULTY_TEXT.unitChange}`);
    const date = formatShortDay(Date.now() + BLOCKS * FAKE_DIFFICULTY.averageMs);
    await expect(page.locator('#tool-result')).toHaveText(
        `The next difficulty change is in ${formatWhole(BLOCKS)} blocks, around ${date}.`,
    );
    await expect(page.locator('#tool-result-detail')).toHaveText(
        'Blocks have come every 11 min 0 s on average this period, slower than the 10-minute target, so mining is set to get about 9.1% easier. The last change was +7.6%.',
    );
    await expect(page.locator('.picture')).toHaveAttribute(
        'data-summary',
        new RegExp(`^found=${FOUND};expected=${FOUND + FAKE_DIFFICULTY.behind};`),
    );
    await expect(page.locator('#picture-plot .g-fill--cool-soft').first()).toBeVisible();
    await expect(page.locator('#picture-caption')).toContainText('Blue: blocks a 10-minute pace');
    const numbers = page.locator('#difficulty-numbers');
    await expect(numbers.locator('.stat', { hasText: DIFFICULTY_TEXT.rows.next })).toContainText(formatWhole(NEXT));
    await expect(numbers.locator('.stat', { hasText: DIFFICULTY_TEXT.rows.found })).toContainText(
        `${formatWhole(FOUND)} of 2,016`,
    );
    await expect(page.locator('#tool-source')).toContainText('Change, pace and date: mempool.space estimate');
    await expect(page.locator('[data-share="print"]')).toBeEnabled();
    await expect(page.locator('.privacy-line')).toHaveText(TOOLS.difficulty.privacy);
    expect(chain.difficulty).toEqual(['https://mempool.space/api/v1/difficulty-adjustment']);
    expect(await overflow(page)).toBe(0);
    expect(realProblems(problems)).toEqual([]);
});

test('when the estimate fails, it still counts the blocks and says the date assumes ten minutes a block', async ({
    page,
}) => {
    await fakeHeightApi(page);
    await page.route(/^https:\/\/mempool\.space\/api\/v1\/difficulty-adjustment$/, (route) => route.abort());
    const problems = watch(page);
    await page.goto('/difficulty');
    await expect(page.locator('#tool-result-detail')).toHaveText(DIFFICULTY_TEXT.noReading);
    await expect(page.locator('#tool-result-figure')).toHaveText(
        `${formatWhole(BLOCKS)} ${DIFFICULTY_TEXT.unitBlocks(BLOCKS)}`,
    );
    await expect(page.locator('#picture-caption')).toHaveText(DIFFICULTY_TEXT.caption);
    await expect(page.locator('[data-share="print"]')).toBeEnabled();
    const refused = /^Failed to load resource/;
    expect(realProblems(problems).filter((text) => !refused.test(text))).toEqual([]);
});

test('the balance names its parts and reads them out, and hides what it cannot know', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the labels sit beside the parts on a wide screen');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    const chain = await fakeHeightApi(page);
    await page.goto('/difficulty?hero=scene');
    const stage = page.getByRole('group', { name: DIFFICULTY_TEXT.sceneLabel });
    await expect(stage).toBeVisible({ timeout: 30_000 });
    const now = page.locator('#scale-part .part-card__now');
    const part = (id: keyof typeof DIFFICULTY_TEXT.parts) =>
        stage.getByRole('button', { name: DIFFICULTY_TEXT.parts[id].label });

    await part('expected').click();
    await expect(now).toHaveText(DIFFICULTY_TEXT.expectedNow(formatWhole(FOUND + FAKE_DIFFICULTY.behind)));
    await part('found').click();
    await expect(now).toHaveText(DIFFICULTY_TEXT.foundNow(formatWhole(FOUND)));
    await part('change').click();
    await expect(now).toHaveText(DIFFICULTY_TEXT.changeNow('−9.1%'));
    await expect(page.locator('#picture-plot .gauge-difficulty')).toBeVisible();
    expect(chain.difficulty).toHaveLength(1);

    await page.route(/^https:\/\/mempool\.space\/api\/v1\/difficulty-adjustment$/, (route) => route.abort());
    await page.reload();
    await expect(part('found')).toBeVisible({ timeout: 30_000 });
    await expect(part('change')).toBeHidden();
    await expect(part('expected')).toBeHidden();
});

test('when only Blockstream answers, it never asks for the estimate', async ({ page }) => {
    const chain = await fakeHeightApi(page);
    await page.route(/^https:\/\/mempool\.space\/api\/blocks\//, (route) => route.abort());
    await page.goto('/difficulty');
    await expect(page.locator('#tool-result-detail')).toHaveText(DIFFICULTY_TEXT.noReading);
    await expect(page.locator('#tool-source')).toContainText('Height: blockstream.info');
    expect(chain.difficulty).toEqual([]);
});

test('offline, it counts from the estimated height and says so', async ({ page }) => {
    await fakeHeightApi(page);
    await page.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false });
    });
    await page.goto('/difficulty');
    await expect(page.locator('#tool-result-detail')).toHaveText(DIFFICULTY_TEXT.estimated);
    await expect(page.locator('#tool-result-figure')).toHaveText(/ blocks? to the next change$/);
});

test('a new block asks for a fresh estimate once', async ({ page, browserName }) => {
    test.skip(
        browserName === 'webkit',
        'Under the fake clock the page never renders in WebKit; polling is unit tested',
    );
    test.setTimeout(90_000);
    const chain = await fakeHeightApi(page);
    await page.clock.install();
    await page.goto('/difficulty');
    await page.clock.runFor(500);
    await expect(page.locator('#tool-result')).toContainText(`${formatWhole(BLOCKS)} blocks`);

    chain.height += 1;
    await page.clock.runFor(46_000);
    await expect(page.locator('#tool-result')).toContainText(`${formatWhole(BLOCKS - 1)} blocks`);
    await page.clock.runFor(46_000);
    expect(chain.difficulty).toHaveLength(2);
});

test('home: the tile counts the blocks to the change, asks for the estimate once and opens the page', async ({
    page,
}) => {
    const chain = await fakeHeightApi(page);
    await page.goto('/?hero=still');
    await expect(page.locator('[data-fact="difficulty"]')).toHaveAttribute('data-roll', formatWhole(BLOCKS));
    await expect(page.locator('[data-chart="difficulty"] .gauge-difficulty')).toBeVisible();
    await expect(page.locator('[data-chart="difficulty"] .g-fill--cool-soft').first()).toBeVisible({ timeout: 15_000 });
    expect(chain.difficulty).toEqual(['https://mempool.space/api/v1/difficulty-adjustment']);
    await page.locator('.tile__link[href="/difficulty"]').click();
    await expect(page).toHaveURL(/\/difficulty$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS.difficulty.name);
});
