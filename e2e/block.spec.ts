import { expect, type Page, test } from '@playwright/test';
import { squaresFor } from '../src/model/block.ts';
import { subsidy } from '../src/model/supply.ts';
import { BLOCK, PICTURE, TOOLS } from '../src/ui/copy.ts';
import { BLOCK_TEXT } from '../src/ui/copy-block.ts';
import { formatBtcExact, formatWhole } from '../src/util/format.ts';
import { realProblems } from './console.ts';
import { FAKE_BLOCK_FEES, FAKE_HEIGHT, FAKE_POOL, fakeHash, fakeHeightApi } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

const txs = (height: number) => 1200 + (height % 7) * 550;
const SAID = BLOCK_TEXT.squares(squaresFor(txs(FAKE_HEIGHT)).per);
const RECENT = (height: number) => `https://mempool.space/api/v1/blocks/${height}`;
const HEIGHT = formatWhole(FAKE_HEIGHT);
const NEW_COINS = formatBtcExact(subsidy(FAKE_HEIGHT));
const FEES = formatBtcExact(FAKE_BLOCK_FEES);
const REWARD = formatBtcExact(subsidy(FAKE_HEIGHT) + FAKE_BLOCK_FEES);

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

test('shows the newest block: its transactions, pool, reward split and fee rates, from one request', async ({
    page,
}) => {
    const chain = await fakeHeightApi(page);
    const problems = watch(page);
    await page.goto('/block');

    const count = `${formatWhole(txs(FAKE_HEIGHT))} transactions`;
    await expect(page.locator('#tool-result-figure')).toHaveText(count);
    await expect(page.locator('#tool-result')).toHaveText(
        `Block ${HEIGHT} holds ${count} and was found by ${FAKE_POOL} 4 min ago.`,
    );
    await expect(page.locator('#tool-result-detail')).toHaveText(
        new RegExp(
            `^It paid the miner ${REWARD.replace('.', '\\.')}: ${NEW_COINS.replace('.', '\\.')} of new coins and ${FEES.replace('.', '\\.')} in fees \\(\\$[\\d,.]+\\)\\.$`,
        ),
    );
    const numbers = page.locator('#block-numbers');
    await expect(numbers.locator('.stat', { hasText: BLOCK_TEXT.rows.pool })).toContainText(FAKE_POOL);
    await expect(numbers.locator('.stat', { hasText: BLOCK_TEXT.rows.median })).toContainText('3 sat/vB');
    await expect(numbers.locator('.stat', { hasText: BLOCK_TEXT.rows.range })).toContainText('1.52 to 141 sat/vB');
    await expect(numbers.locator('.stat', { hasText: BLOCK_TEXT.rows.fees })).toContainText(/% of the reward$/);
    await expect(page.locator('.picture')).toHaveAttribute('data-picture', 'block');
    await expect(page.locator('#picture-caption')).toContainText(`${SAID}, lowest fee rate at the bottom`);
    await expect(page.locator('#picture-plot .gauge-block')).toBeVisible();
    const { squares } = squaresFor(txs(FAKE_HEIGHT));
    await expect(page.locator('.picture')).toHaveAttribute('data-summary', new RegExp(`^squares=${squares};`));
    await expect(page.locator('#picture-plot .g-tone--5').first()).toBeVisible();
    await expect(page.locator('#tool-source')).toContainText('Pool and fees: mempool.space');
    await expect(page.locator('[data-share="print"]')).toBeEnabled();
    await expect(page.locator('.privacy-line')).toHaveText(TOOLS.block.privacy);
    expect(chain.details).toEqual([RECENT(FAKE_HEIGHT)]);
    expect(await overflow(page)).toBe(0);
    expect(realProblems(problems)).toEqual([]);
});

test('when only Blockstream answers, it shows the block and says the fees were not reported', async ({ page }) => {
    const chain = await fakeHeightApi(page);
    await page.route(/^https:\/\/mempool\.space\/api\/blocks\//, (route) => route.abort());
    await page.goto('/block');
    await expect(page.locator('#tool-result')).toHaveText(
        `Block ${HEIGHT} holds ${formatWhole(txs(FAKE_HEIGHT))} transactions and was found 4 min ago.`,
    );
    await expect(page.locator('#tool-result-detail')).toHaveText(BLOCK_TEXT.detailNoFees(NEW_COINS));
    await expect(page.locator('#picture-caption')).toHaveText(BLOCK_TEXT.captionNoFees(SAID));
    await expect(page.locator('#picture-plot .g-tone--plain').first()).toBeVisible();
    await expect(page.locator('#tool-source')).toContainText('Block: blockstream.info');
    expect(chain.details).toEqual([]);
});

test('a failed pool and fees request leaves the block itself on screen', async ({ page }) => {
    await fakeHeightApi(page);
    await page.route(/^https:\/\/mempool\.space\/api\/v1\/blocks\//, (route) => route.abort());
    const problems = watch(page);
    await page.goto('/block');
    await expect(page.locator('#tool-result-figure')).toHaveText(/ transactions$/);
    await expect(page.locator('#tool-result-detail')).toHaveText(BLOCK_TEXT.detailNoFees(NEW_COINS));
    await expect(page.locator('#block-numbers .stat', { hasText: BLOCK_TEXT.rows.pool })).toContainText(
        BLOCK_TEXT.unknown,
    );
    const refused = /^Failed to load resource/;
    expect(realProblems(problems).filter((text) => !refused.test(text))).toEqual([]);
});

test('offline, there is no block to show and nothing to print', async ({ page }) => {
    await fakeHeightApi(page);
    await page.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false });
    });
    await page.goto('/block');
    await expect(page.locator('#tool-result')).toHaveText(BLOCK_TEXT.estimated);
    await expect(page.locator('[data-share="print"]')).toBeDisabled();
    await expect(page.locator('#block-detail')).toBeHidden();
    await expect(page.locator('#block-explorer')).toBeHidden();
});

test('a new block replaces the old one and asks for the fees once, but a picked block stays', async ({
    page,
    browserName,
}) => {
    test.skip(
        browserName === 'webkit',
        'Under the fake clock the page never renders in WebKit; polling is unit tested',
    );
    test.setTimeout(90_000);
    const chain = await fakeHeightApi(page);
    await page.clock.install();
    await page.goto('/block');
    await page.clock.runFor(500);
    await expect(page.locator('#tool-result')).toContainText(`Block ${HEIGHT} `);

    chain.height += 1;
    await page.clock.runFor(46_000);
    await expect(page.locator('#tool-result')).toContainText(`Block ${formatWhole(FAKE_HEIGHT + 1)} `);
    await expect(page.locator('#tool-result')).toContainText(FAKE_POOL);
    await page.clock.runFor(46_000);
    expect(chain.details).toEqual([RECENT(FAKE_HEIGHT), RECENT(FAKE_HEIGHT + 1)]);

    await page.getByRole('button', { name: new RegExp(`^Block ${HEIGHT}, `) }).click();
    chain.height += 1;
    await page.clock.runFor(46_000);
    await expect(page.locator('#block-pick-row .pick').first()).toHaveAttribute('data-height', String(FAKE_HEIGHT + 2));
    await expect(page.locator('#tool-result')).toContainText(`Block ${HEIGHT} `);
    await expect(page.locator('#block-pick-row .pick[aria-pressed="true"]')).toHaveAttribute(
        'data-height',
        String(FAKE_HEIGHT),
    );
});

test('the recent blocks open one by one from the same answer, by tap or keyboard', async ({ page }) => {
    const chain = await fakeHeightApi(page);
    const problems = watch(page);
    await page.goto('/block');
    const picks = page.locator('#block-pick-row .pick');
    await expect(picks).toHaveCount(8);
    await expect(picks.first()).toHaveAttribute('aria-pressed', 'true');
    await expect(picks.locator('.pick__age')).toHaveText(
        [4, 13, 22, 31, 40, 49, 58, 67].map((min) => BLOCK_TEXT.pickAge(min * 60 + 30)),
    );
    await expect(page.locator('#tool-result .result__pool')).toHaveText(FAKE_POOL);
    await expect(page.locator('#tool-result .result__age')).toHaveText('4 min ago');
    const explorer = page.getByRole('link', { name: BLOCK.explorer });
    await expect(explorer).toHaveAttribute('href', `https://mempool.space/block/${fakeHash(FAKE_HEIGHT)}`);
    await expect(explorer).toHaveAttribute('target', '_blank');
    await expect(page.getByRole('heading', { name: BLOCK.pick })).toBeVisible();
    for (const box of await picks.evaluateAll((buttons) =>
        buttons.map((button) => button.getBoundingClientRect().height),
    ))
        expect(box).toBeGreaterThanOrEqual(44);

    const older = FAKE_HEIGHT - 2;
    const third = page.getByRole('button', { name: new RegExp(`^Block ${formatWhole(older)}, `) });
    await third.click();
    await expect(third).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#tool-result .result__pool')).toHaveText('Pool 2');
    await expect(page.locator('#tool-result .result__age')).toHaveText('22 min ago');
    await expect(explorer).toHaveAttribute('href', `https://mempool.space/block/${fakeHash(older)}`);
    await expect(picks.first()).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#tool-result')).toHaveText(
        `Block ${formatWhole(older)} holds ${formatWhole(txs(older))} transactions and was found by Pool 2 22 min ago.`,
    );
    await expect(page.locator('#block-numbers .stat', { hasText: BLOCK_TEXT.rows.height })).toContainText(
        formatWhole(older),
    );
    await expect(page.locator('.picture')).toHaveAttribute(
        'data-summary',
        new RegExp(`^squares=${squaresFor(txs(older)).squares};`),
    );
    await expect(page.locator('[data-share="print"]')).toBeEnabled();

    await third.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await expect(page.locator('#tool-result')).toContainText(`Block ${formatWhole(older + 1)} `);
    expect(chain.details).toEqual([RECENT(FAKE_HEIGHT)]);
    expect(await overflow(page)).toBe(0);
    expect(realProblems(problems)).toEqual([]);
});

test('home: the tile counts the transactions and draws the reward, and the top bar and strip open the page', async ({
    page,
}) => {
    const chain = await fakeHeightApi(page);
    await page.goto('/?hero=still');
    await expect(page.locator('[data-fact="block"]')).toHaveAttribute('data-roll', formatWhole(txs(FAKE_HEIGHT)));
    await expect.poll(() => chain.details).toEqual([RECENT(FAKE_HEIGHT)]);
    await expect(page.locator('[data-chart="block"] .gauge-block')).toBeVisible();
    await expect(page.locator('.now__item').first()).toHaveAttribute('href', '/block');
    await page.locator('#status-block').click();
    await expect(page).toHaveURL(/\/block$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS.block.name);
    await expect(page.locator('#tool-result')).not.toHaveText(BLOCK.loading);
});

test('the picture is a titled one, carried on the postcard', async ({ page }) => {
    await fakeHeightApi(page);
    await page.goto('/block');
    await expect(page.locator('.picture__title')).toHaveText(PICTURE.blockTitle);
});
