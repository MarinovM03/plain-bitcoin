import { expect, type Page, test } from '@playwright/test';
import { ADDRESS, QUANTUM, TOOLS } from '../src/ui/copy.ts';
import { ADDRESS_TEXT } from '../src/ui/copy-address.ts';
import { POSTCARD } from '../src/ui/copy-postcard.ts';
import { QUANTUM_TEXT } from '../src/ui/copy-quantum.ts';
import { realProblems } from './console.ts';
import { fakeHeightApi, isStatusFeed } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

const SEGWIT = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';
const TAPROOT = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0';
const TESTNET = 'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx';
const MADE_UP_SEED = 'made up words for a plain test of the guard only here';

const side = (funded: number, spent: number, txs: number) => ({
    funded_txo_count: txs,
    funded_txo_sum: funded,
    spent_txo_count: spent > 0 ? 1 : 0,
    spent_txo_sum: spent,
    tx_count: txs,
});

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

async function fakeAddress(page: Page, chain: ReturnType<typeof side>, pending = side(0, 0, 0)) {
    await page.route(/^https:\/\/mempool\.space\/api\/address\//, (route) =>
        route.fulfill({
            json: { chain_stats: chain, mempool_stats: pending },
            headers: { 'access-control-allow-origin': '*' },
        }),
    );
}

test.beforeEach(async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
    await page.goto('/quantum');
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'quantum');
    await expect(page.locator('#tool-result')).toHaveText(QUANTUM.empty);
});

test('decides from the type in the browser, and sends nothing until Check on chain', async ({ page }) => {
    const { external, problems } = watch(page);
    const lookup = page.getByRole('button', { name: QUANTUM.lookUp });
    await expect(lookup).toBeDisabled();
    await page.getByLabel(ADDRESS.field).fill(SEGWIT);
    await expect(page.locator('#tool-result-figure')).toHaveText(QUANTUM_TEXT.figures.hidden);
    await expect(page.locator('#tool-result')).toHaveText(QUANTUM_TEXT.hiddenByType.headline);
    await expect(page.locator('.picture')).toHaveAttribute('data-summary', 'state=hidden;exposed=false');
    await expect(lookup).toBeEnabled();

    await page.getByLabel(ADDRESS.field).fill(TAPROOT);
    await expect(page.locator('#tool-result-figure')).toHaveText(QUANTUM_TEXT.figures.shown);
    await expect(page.locator('.picture')).toHaveAttribute('data-summary', 'state=shown;exposed=true');
    await expect(page.locator('[data-share="print"]')).toBeEnabled();
    await expect(page.locator('.privacy-line')).toHaveText(TOOLS.quantum.privacy);
    expect(external).toEqual([]);
    expect(realProblems(problems)).toEqual([]);
});

test('an address that spent before and still holds coins has its key revealed', async ({ page }) => {
    await fakeAddress(page, side(90_000, 40_000, 3));
    const { external } = watch(page);
    await page.getByLabel(ADDRESS.field).fill(SEGWIT);
    await page.getByRole('button', { name: QUANTUM.lookUp }).click();
    await expect(page.locator('#tool-result-figure')).toHaveText(QUANTUM_TEXT.figures.revealed);
    await expect(page.locator('#tool-result')).toHaveText(QUANTUM_TEXT.revealed.headline);
    await expect(page.locator('#tool-result-detail')).toHaveText(
        QUANTUM_TEXT.revealed.detail('0.0005 BTC (50,000 sats)'),
    );
    await expect(page.locator('.picture')).toHaveAttribute('data-summary', 'state=revealed;exposed=true');
    await expect(page.locator('#tool-source')).toContainText('mempool.space, checked');
    expect(external).toEqual([`https://mempool.space/api/address/${SEGWIT}`]);
});

test('an address that never spent keeps its key hidden, and a waiting spend is called out', async ({ page }) => {
    await fakeAddress(page, side(50_000, 0, 1), side(0, 50_000, 1));
    await page.getByLabel(ADDRESS.field).fill(SEGWIT);
    await page.getByRole('button', { name: QUANTUM.lookUp }).click();
    await expect(page.locator('#tool-result')).toHaveText(QUANTUM_TEXT.hidden.headline);
    await expect(page.locator('#tool-result-detail')).toHaveText(
        `${QUANTUM_TEXT.hidden.detail('0.0005 BTC (50,000 sats)')} ${QUANTUM_TEXT.waiting}`,
    );
});

test('a changed address drops the old answer from the chain', async ({ page }) => {
    await fakeAddress(page, side(90_000, 40_000, 3));
    await page.getByLabel(ADDRESS.field).fill(SEGWIT);
    await page.getByRole('button', { name: QUANTUM.lookUp }).click();
    await expect(page.locator('#tool-result-figure')).toHaveText(QUANTUM_TEXT.figures.revealed);
    await page.getByLabel(ADDRESS.field).fill(TAPROOT);
    await expect(page.locator('#tool-result')).toHaveText(QUANTUM_TEXT.shownByType.headline);
    await expect(page.locator('#tool-source')).toHaveText(QUANTUM_TEXT.source(null));
});

test('a failed check says so and keeps the answer from the type', async ({ page }) => {
    await page.route(/^https:\/\/mempool\.space\/api\/address\//, (route) => route.abort());
    await page.getByLabel(ADDRESS.field).fill(SEGWIT);
    await page.getByRole('button', { name: QUANTUM.lookUp }).click();
    await expect(page.locator('#quantum-status')).toHaveText(QUANTUM_TEXT.failed);
    await expect(page.locator('#tool-result')).toHaveText(QUANTUM_TEXT.hiddenByType.headline);
    await expect(page.getByRole('button', { name: QUANTUM.lookUp })).toBeEnabled();
});

test('a seed is cleared, a test address is never looked up, and an invalid one is called out', async ({ page }) => {
    const field = page.getByLabel(ADDRESS.field);
    await field.fill(MADE_UP_SEED);
    await expect(page.locator('#quantum-guard')).toHaveText(ADDRESS_TEXT.secret);
    await expect(field).toHaveValue('');

    await field.fill(TESTNET);
    await expect(page.locator('#tool-result-detail')).toContainText(QUANTUM_TEXT.testnet);
    await expect(page.getByRole('button', { name: QUANTUM.lookUp })).toBeDisabled();

    await field.fill(`${SEGWIT.slice(0, -1)}q`);
    await expect(page.locator('#tool-result-figure')).toHaveText(QUANTUM_TEXT.figures.invalid);
    await expect(page.locator('[data-share="print"]')).toBeDisabled();
});

test('explains why the key matters and links the proposals in a new tab', async ({ page }) => {
    await expect(page.getByRole('heading', { name: QUANTUM_TEXT.about.heading })).toBeVisible();
    for (const item of QUANTUM_TEXT.proposals.items) {
        const link = page.getByRole('link', { name: item.name });
        await expect(link).toHaveAttribute('href', item.url);
        await expect(link).toHaveAttribute('target', '_blank');
    }
    await expect(page.locator('#quantum-proposals')).toContainText(QUANTUM_TEXT.reviewed);
});

test('the postcard never carries the address', async ({ page }) => {
    await page.getByLabel(ADDRESS.field).fill(TAPROOT);
    await expect(page.locator('[data-share="print"]')).toBeEnabled();
    const post = new URL((await page.locator('[data-share-post]').getAttribute('href')) ?? '');
    const text = post.searchParams.get('text') ?? '';
    expect(text).toContain(POSTCARD.quantum.line.shown);
    expect(text).not.toContain(TAPROOT.slice(4, 20));
});
