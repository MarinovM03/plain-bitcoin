import { expect, type Page, test } from '@playwright/test';
import { QUANTUM_SUPPLY } from '../src/data/quantum-supply.ts';
import { ADDRESS, HOME, QUANTUM, TOOLS } from '../src/ui/copy.ts';
import { ADDRESS_TEXT } from '../src/ui/copy-address.ts';
import { POSTCARD } from '../src/ui/copy-postcard.ts';
import { QUANTUM_TEXT } from '../src/ui/copy-quantum.ts';
import { formatDay, formatShortDay, isoDayMs } from '../src/util/format.ts';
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

const SPENT_AT = Date.UTC(2023, 2, 14) / 1000;
const MOVES = [
    { time: SPENT_AT + 86_400 * 200, from: false },
    { time: SPENT_AT, from: true },
    { time: SPENT_AT - 86_400 * 90, from: false },
].map((move, i) => ({
    txid: String(i + 1).padStart(64, '0'),
    status: { confirmed: true, block_time: move.time },
    vin: [{ prevout: { scriptpubkey_address: move.from ? SEGWIT : 'bc1qsomeoneelse' } }],
    vout: [{ scriptpubkey_address: SEGWIT }],
}));

async function fakeAddress(page: Page, chain: ReturnType<typeof side>, pending = side(0, 0, 0)) {
    await page.route(/^https:\/\/mempool\.space\/api\/address\//, (route) =>
        route.fulfill({
            json: route.request().url().includes('/txs/chain') ? MOVES : { chain_stats: chain, mempool_stats: pending },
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
    await expect(page.locator('#quantum-explorer')).toBeHidden();
    await page.getByLabel(ADDRESS.field).fill(SEGWIT);
    await expect(page.locator('#tool-result-figure')).toHaveText(QUANTUM_TEXT.figures.hidden);
    await expect(page.locator('#tool-result')).toHaveText(QUANTUM_TEXT.hiddenByType.headline);
    await expect(page.locator('.picture')).toHaveAttribute('data-summary', 'state=hidden;exposed=false;moves=0');
    await expect(lookup).toBeEnabled();

    await page.getByLabel(ADDRESS.field).fill(TAPROOT);
    await expect(page.locator('#tool-result-figure')).toHaveText(QUANTUM_TEXT.figures.shown);
    await expect(page.locator('.picture')).toHaveAttribute('data-summary', 'state=shown;exposed=true;moves=0');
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
    await expect(page.locator('#tool-source')).toContainText('mempool.space, checked');
    await expect(page.locator('#quantum-since')).toHaveText(
        QUANTUM_TEXT.since.revealed(formatShortDay(SPENT_AT * 1000)),
    );
    const stats = page.locator('#quantum-stats');
    await expect(stats.locator('.quantum-stats__item--received')).toHaveText(`${QUANTUM_TEXT.stats.received}3times`);
    await expect(stats.locator('.quantum-stats__item--spent')).toHaveText(`${QUANTUM_TEXT.stats.spent}1time`);
    await expect(stats.locator('.quantum-stats__item--holds')).toHaveText(`${QUANTUM_TEXT.stats.holds}0.0005 BTC`);
    await expect(page.locator('.picture')).toHaveAttribute('data-summary', 'state=revealed;exposed=true;moves=3');
    await expect(page.locator('.picture')).toHaveAttribute('data-history', '');
    await expect(page.locator('#picture-plot')).toContainText(QUANTUM_TEXT.picture.history('3', true));
    await expect(page.locator('#picture-plot')).toContainText(QUANTUM_TEXT.picture.onChainSince('2023'));
    expect(external).toEqual([
        `https://mempool.space/api/address/${SEGWIT}`,
        `https://mempool.space/api/address/${SEGWIT}/txs/chain`,
    ]);
});

test('shows the numbers at once and dates the key when the transactions arrive', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route(/^https:\/\/mempool\.space\/api\/address\//, async (route) => {
        const history = route.request().url().includes('/txs/chain');
        if (history) await held;
        await route.fulfill({
            json: history ? MOVES : { chain_stats: side(90_000, 40_000, 3), mempool_stats: side(0, 0, 0) },
            headers: { 'access-control-allow-origin': '*' },
        });
    });
    await page.getByLabel(ADDRESS.field).fill(SEGWIT);
    await page.getByRole('button', { name: QUANTUM.lookUp }).click();
    await expect(page.locator('#quantum-stats')).toBeVisible();
    await expect(page.locator('#tool-result-figure')).toHaveText(QUANTUM_TEXT.figures.revealed);
    await expect(page.locator('#quantum-since')).toHaveText(QUANTUM_TEXT.readingHistory);
    await expect(page.getByRole('button', { name: QUANTUM.lookUp })).toBeEnabled();
    release();
    await expect(page.locator('#quantum-since')).toHaveText(
        QUANTUM_TEXT.since.revealed(formatShortDay(SPENT_AT * 1000)),
    );
    await expect(page.locator('.picture')).toHaveAttribute('data-summary', 'state=revealed;exposed=true;moves=3');
});

test('Enter checks on chain, and an unused Taproot address says nothing has been sent to it', async ({ page }) => {
    await fakeAddress(page, side(0, 0, 0));
    const field = page.getByLabel(ADDRESS.field);
    await field.fill(TAPROOT);
    await field.press('Enter');
    await expect(page.locator('#tool-result-detail')).toHaveText(QUANTUM_TEXT.shown.unused);
    await expect(page.locator('#quantum-stats .quantum-stats__item--none')).toBeVisible();
    const explorer = page.locator('#quantum-explorer');
    await expect(explorer).toHaveAttribute('href', `https://mempool.space/address/${TAPROOT}`);
    await expect(explorer).toHaveAttribute('target', '_blank');
});

test('explains the three keys behind a toggle under the picture', async ({ page }) => {
    const toggle = page.locator('#quantum-keys summary');
    await expect(toggle).toHaveText(QUANTUM_TEXT.keys.toggle);
    const first = QUANTUM_TEXT.keys.items[0];
    await expect(page.getByText(first.text)).toBeHidden();
    await toggle.click();
    await expect(page.getByText(first.text)).toBeVisible();
});

test('names the address type and marks where the key or its hash sits', async ({ page }) => {
    const field = page.getByLabel(ADDRESS.field);
    await field.fill(SEGWIT);
    await expect(page.locator('#quantum-type')).toContainText(QUANTUM_TEXT.badge.p2wpkh);
    await expect(page.locator('#quantum-type')).toContainText(QUANTUM_TEXT.badgeKey.hidden);
    await expect(page.locator('#quantum-parts-note')).toHaveText(QUANTUM_TEXT.parts.hashKey(20));
    await expect(page.locator('.quantum-mark--hash')).toHaveText(SEGWIT.slice(4, -6));

    await field.fill(TAPROOT);
    await expect(page.locator('#quantum-type')).toContainText(QUANTUM_TEXT.badge.p2tr);
    await expect(page.locator('#quantum-parts-note')).toHaveText(QUANTUM_TEXT.parts.key);
    await expect(page.locator('.quantum-mark--key')).toBeVisible();

    await field.fill('');
    await expect(page.locator('#quantum-type')).toBeHidden();
    await expect(page.locator('#quantum-parts')).toBeHidden();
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
    await expect(page.locator('#tool-result-detail')).toContainText(QUANTUM_TEXT.testnetNote);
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

test('shows how much of all bitcoin has a hidden key, split three ways, with its source', async ({ page }) => {
    const supply = page.locator('#quantum-supply');
    await expect(supply.getByRole('heading', { name: QUANTUM_TEXT.supply.heading })).toBeVisible();
    await expect(supply.locator('.quantum-supply__number')).toHaveText('69.8%');
    const items = supply.locator('.quantum-supply__item');
    await expect(items).toHaveCount(3);
    await expect(items.nth(0)).toContainText(QUANTUM_TEXT.supply.amount('13.99', '69.8%'));
    await expect(items.nth(1)).toContainText(QUANTUM_TEXT.supply.parts.type);
    await expect(items.nth(2)).toContainText(QUANTUM_TEXT.supply.amount('4.12', '20.6%'));
    const widths = await supply
        .locator('.quantum-supply__part')
        .evaluateAll((parts) => parts.map((part) => part.getBoundingClientRect().width));
    expect(widths[0] ?? 0).toBeGreaterThan(((widths[1] ?? 0) + (widths[2] ?? 0)) * 2);
    await expect(supply).toContainText(QUANTUM_TEXT.supply.source(formatDay(isoDayMs(QUANTUM_SUPPLY.asOf))));
    const link = supply.getByRole('link', { name: QUANTUM_TEXT.supply.method });
    await expect(link).toHaveAttribute('href', QUANTUM_SUPPLY.source);
    await expect(link).toHaveAttribute('target', '_blank');
});

test('Bitcoin right now and the home tile carry the same share and its date', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-fact="quantum"]')).toHaveText('69.8%');
    const date = formatDay(isoDayMs(QUANTUM_SUPPLY.asOf));
    const cell = page.locator('.now__item[href="/quantum"]');
    await expect(cell.locator('.now__label')).toHaveText(HOME.now.quantum.label);
    await expect(cell.locator('[data-now="quantum"]')).toHaveText('69.8%');
    await expect(cell.locator('[data-now-unit="quantum"]')).toHaveText(HOME.now.quantum.unit(date));
    await expect(page.locator('[data-unit="quantum"]')).toHaveText(
        HOME.facts.quantum.unit(formatDay(isoDayMs(QUANTUM_SUPPLY.asOf))),
    );
});

test('the postcard never carries the address', async ({ page }) => {
    await page.getByLabel(ADDRESS.field).fill(TAPROOT);
    await expect(page.locator('[data-share="print"]')).toBeEnabled();
    const post = new URL((await page.locator('[data-share-post]').getAttribute('href')) ?? '');
    const text = post.searchParams.get('text') ?? '';
    expect(text).toContain(POSTCARD.quantum.line.shown);
    expect(text).not.toContain(TAPROOT.slice(4, 20));
});
