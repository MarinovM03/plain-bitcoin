import { expect, type Page, test } from '@playwright/test';
import { ADDRESS_SAMPLES } from '../src/ui/address-view.ts';
import { ADDRESS } from '../src/ui/copy.ts';
import { ADDRESS_TEXT } from '../src/ui/copy-address.ts';
import { COMPARE } from '../src/ui/copy-compare.ts';
import { realProblems } from './console.ts';
import { fakeHeightApi, isStatusFeed } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

const TAPROOT = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0';
const SEGWIT = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';
const TYPO = `${TAPROOT.slice(0, 20)}q${TAPROOT.slice(21)}`;
const INVOICE = 'lnbc2500u1pvjluezpp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypq';
const MADE_UP_SEED = 'made up words for a plain test of the guard only here';
const madeUpExtended = (prefix: string) => `${prefix}${'A1b2C3d4E5'.repeat(11).slice(0, 107)}`;

const STATS = {
    address: TAPROOT,
    chain_stats: {
        funded_txo_count: 2,
        funded_txo_sum: 80_000,
        spent_txo_count: 1,
        spent_txo_sum: 30_000,
        tx_count: 3,
    },
    mempool_stats: { funded_txo_count: 0, funded_txo_sum: 0, spent_txo_count: 0, spent_txo_sum: 0, tx_count: 0 },
};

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

async function fakeAddressApi(page: Page) {
    const calls: string[] = [];
    await page.route(/^https:\/\/mempool\.space\/api\/address\//, (route) => {
        calls.push(route.request().url());
        return route.fulfill({ json: STATS, headers: { 'access-control-allow-origin': '*' } });
    });
    return calls;
}

async function horizontalOverflow(page: Page): Promise<number> {
    return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

test.beforeEach(async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
    await page.goto('/address');
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'address');
    await expect(page.locator('#tool-result')).toHaveText(ADDRESS.empty);
});

test('decodes offline and asks mempool.space only after the tap', async ({ page }) => {
    const calls = await fakeAddressApi(page);
    const { external, problems } = watch(page);
    const input = page.getByLabel(ADDRESS.field);

    await input.fill(TAPROOT);
    await expect(page.locator('#tool-result')).toHaveText(ADDRESS_TEXT.headline(ADDRESS_TEXT.types.p2tr));
    await expect(page.locator('#tool-result-detail')).toHaveText(ADDRESS_TEXT.detail('Bitcoin mainnet', 'Bech32m'));
    await expect(page.locator('#address-text .part')).toHaveText([
        'bc',
        '1',
        'p',
        '0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vq',
        'zk5jj0',
    ]);
    await expect(page.locator('#address-multisig')).toBeVisible();
    await expect(page.getByText(ADDRESS.apiNote)).toBeVisible();
    await expect(page.locator('#address-explorer')).toHaveAttribute('href', `https://mempool.space/address/${TAPROOT}`);

    await input.fill(SEGWIT);
    await expect(page.locator('#tool-result')).toHaveText(ADDRESS_TEXT.headline(ADDRESS_TEXT.types.p2wpkh));
    await page.waitForTimeout(1000);
    expect(external).toEqual([]);

    await page.getByRole('button', { name: ADDRESS.lookUp }).click();
    await expect(page.locator('#address-chain')).toContainText('0.0005 BTC (50,000 sats)');
    await expect(page.locator('#address-lookup-status')).toContainText('mempool.space, checked');
    expect(calls).toEqual([`https://mempool.space/api/address/${SEGWIT}`]);
    expect(external).toEqual(calls);

    await input.fill(TAPROOT);
    await expect(page.locator('#address-chain')).toBeHidden();
    expect(await horizontalOverflow(page)).toBe(0);
    expect(realProblems(problems)).toEqual([]);
});

test('each sample fills the field and is decoded as its type, with nothing sent', async ({ page }) => {
    const { external } = watch(page);
    for (const type of Object.keys(ADDRESS_SAMPLES) as (keyof typeof ADDRESS_SAMPLES)[]) {
        await page.getByRole('button', { name: ADDRESS.samples[type], exact: true }).click();
        await expect(page.getByLabel(ADDRESS.field)).toHaveValue(ADDRESS_SAMPLES[type]);
        await expect(page.locator('#tool-result')).toHaveText(ADDRESS_TEXT.headline(ADDRESS_TEXT.types[type]));
    }
    expect(external).toEqual([]);
});

test('a one-character typo is a checksum failure with the character marked', async ({ page }) => {
    await page.getByLabel(ADDRESS.field).fill(TYPO);
    await expect(page.locator('#tool-result')).toHaveText(ADDRESS_TEXT.invalid.checksum);
    await expect(page.locator('#tool-result-detail')).toHaveText(ADDRESS_TEXT.why.checksumAt(21));
    await expect(page.locator('#address-text .part--suspect')).toHaveText('q');
    await expect(page.locator('#address-text .part--checksum')).toHaveText('zk5jj0');
    await expect(page.getByRole('button', { name: ADDRESS.lookUp })).toBeDisabled();
    await expect(page.locator('.share-bar button').first()).toBeDisabled();
    expect(await horizontalOverflow(page)).toBe(0);
});

test('a Lightning invoice is named as one, not decoded', async ({ page }) => {
    await page.getByLabel(ADDRESS.field).fill(INVOICE);
    await expect(page.locator('#tool-result')).toHaveText(ADDRESS_TEXT.lightningHeadline);
    await expect(page.locator('#address-parts')).toBeHidden();
    await expect(page.getByRole('button', { name: ADDRESS.lookUp })).toBeDisabled();
});

test('the secrets guard clears a seed phrase or private key and sends nothing', async ({ page }) => {
    const { external, problems } = watch(page);
    const input = page.getByLabel(ADDRESS.field);
    for (const secret of [MADE_UP_SEED, madeUpExtended('xprv')]) {
        await input.fill(SEGWIT);
        await expect(page.locator('#tool-result')).toHaveText(ADDRESS_TEXT.headline(ADDRESS_TEXT.types.p2wpkh));
        await input.fill(secret);
        await expect(page.locator('#address-guard')).toHaveText(ADDRESS_TEXT.secret);
        await expect(input).toHaveValue('');
        await expect(page.locator('#tool-result')).toHaveText(ADDRESS.empty);
        await expect(page.locator('#address-parts')).toBeHidden();
        await expect(page.getByRole('button', { name: ADDRESS.lookUp })).toBeDisabled();
    }
    await page.waitForTimeout(500);
    expect(external).toEqual([]);
    expect(page.url()).toMatch(/\/address$/);
    expect(
        await page.evaluate(
            () =>
                Object.keys(localStorage).filter((key) => key !== 'plain-bitcoin:last-block').length +
                sessionStorage.length,
        ),
    ).toBe(0);
    expect(realProblems(problems)).toEqual([]);
});

test('the guard sees through hidden characters, numbering and labels, and Enter submits nothing', async ({ page }) => {
    const { external, problems } = watch(page);
    const input = page.getByLabel(ADDRESS.field);
    const words = MADE_UP_SEED.split(' ');
    for (const secret of [
        words.join('​ '),
        words.map((word, i) => `${i + 1}.${word}`).join(' '),
        `my seed: ${MADE_UP_SEED}.`,
        JSON.stringify(words),
        `​${madeUpExtended('xprv')}`,
        `key: L${'x'.repeat(51)}`,
    ]) {
        await input.fill(secret);
        await expect(page.locator('#address-guard')).toHaveText(ADDRESS_TEXT.secret);
        await expect(input).toHaveValue('');
        await input.press('Enter');
    }
    await input.fill(SEGWIT);
    await input.press('Enter');
    await expect(page.locator('#tool-result')).toHaveText(ADDRESS_TEXT.headline(ADDRESS_TEXT.types.p2wpkh));
    await page.waitForTimeout(500);
    expect(external).toEqual([]);
    expect(page.url()).toMatch(/\/address$/);
    const stored = await page.evaluate(async () => {
        const databases = typeof indexedDB.databases === 'function' ? await indexedDB.databases() : [];
        const kept = Object.keys(localStorage).filter((key) => key !== 'plain-bitcoin:last-block');
        return kept.length + sessionStorage.length + databases.length + document.cookie.length;
    });
    expect(stored).toBe(0);
    expect(realProblems(problems)).toEqual([]);
});

test('a huge paste is answered at once and never looked up', async ({ page }) => {
    const { external } = watch(page);
    const input = page.getByLabel(ADDRESS.field);
    await input.fill('2'.repeat(100_000));
    await expect(page.locator('#tool-result')).toHaveText(ADDRESS_TEXT.invalid.long, { timeout: 3000 });
    await expect(page.getByRole('button', { name: ADDRESS.lookUp })).toBeDisabled();
    await input.fill(`<svg onload=alert(1)><script>alert(2)</script>javascript:alert(3)\u0000‮`);
    await expect(page.locator('#tool-result')).toHaveText(ADDRESS_TEXT.invalid.unknown);
    expect(await page.locator('svg[onload], #main script').count()).toBe(0);
    expect(external).toEqual([]);
});

function swap(text: string, at: number, char: string): string {
    return `${text.slice(0, at)}${char}${text.slice(at + 1)}`;
}

test('compare finds the same address, ignoring case in bc1 and a bitcoin: link', async ({ page }) => {
    const { external, problems } = watch(page);
    const result = page.locator('#compare-result');
    await expect(page.locator('#address-compare')).toBeHidden();
    await page.getByLabel(ADDRESS.field).fill(SEGWIT);
    await page.getByLabel(COMPARE.field).fill(SEGWIT);
    await expect(result).toHaveAttribute('data-state', 'same');
    await expect(page.locator('#compare-verdict')).toHaveText(COMPARE.same);
    await expect(page.locator('#compare-why')).toHaveText(COMPARE.sameWhy);

    await page.getByLabel(COMPARE.field).fill(` bitcoin:${SEGWIT.toUpperCase()}?amount=1 `);
    await expect(page.locator('#compare-why')).toHaveText(COMPARE.sameCase);
    await expect(page.locator('#compare-rows mark')).toHaveCount(0);
    await expect(page.locator('#compare-first')).toHaveText(SEGWIT);
    await expect(page.locator('#compare-second')).toHaveText(SEGWIT.toUpperCase());
    expect(external).toEqual([]);
    expect(realProblems(problems)).toEqual([]);
});

test('compare marks a lookalike character by character and warns that the ends match', async ({ page }) => {
    const { external } = watch(page);
    const lookalike = swap(swap(swap(TAPROOT, 14, 'x'), 22, 'y'), 33, 'z');
    await page.getByLabel(ADDRESS.field).fill(TAPROOT);
    await page.getByLabel(COMPARE.field).fill(lookalike);

    await expect(page.locator('#compare-result')).toHaveAttribute('data-state', 'differ');
    await expect(page.locator('#compare-verdict')).toHaveText(COMPARE.differ);
    await expect(page.locator('#compare-why')).toHaveText(`${COMPARE.at([15, 23, 34])} ${COMPARE.lookalike}`);
    await expect(page.locator('#compare-first mark')).toHaveText([TAPROOT[14], TAPROOT[22], TAPROOT[33]] as string[]);
    await expect(page.locator('#compare-second mark')).toHaveText(['x', 'y', 'z']);
    await expect(page.locator('#compare-second')).toHaveText(lookalike);
    expect(await horizontalOverflow(page)).toBe(0);
    expect(external).toEqual([]);
});

test('compare marks only an inserted character, and a case change in a legacy address is real', async ({ page }) => {
    const longer = `${SEGWIT.slice(0, 10)}m${SEGWIT.slice(10)}`;
    await page.getByLabel(ADDRESS.field).fill(SEGWIT);
    await page.getByLabel(COMPARE.field).fill(longer);
    await expect(page.locator('#compare-why')).toHaveText(
        `${COMPARE.lengths(SEGWIT.length, longer.length)} ${COMPARE.lookalike}`,
    );
    await expect(page.locator('#compare-first mark')).toHaveCount(0);
    await expect(page.locator('#compare-second mark')).toHaveText(['m']);

    const legacy = ADDRESS_SAMPLES.p2pkh;
    await page.getByLabel(ADDRESS.field).fill(legacy);
    await page.getByLabel(COMPARE.field).fill(swap(legacy, 3, 'Z'));
    await expect(page.locator('#compare-verdict')).toHaveText(COMPARE.differ);
    await expect(page.locator('#compare-second mark')).toHaveText(['Z']);
});

test('compare clears a seed in its field, refuses a huge paste and goes away with the main address', async ({
    page,
}) => {
    const { external } = watch(page);
    const field = page.getByLabel(COMPARE.field);
    await page.getByLabel(ADDRESS.field).fill(SEGWIT);
    await field.fill(MADE_UP_SEED);
    await expect(page.locator('#compare-guard')).toHaveText(ADDRESS_TEXT.secret);
    await expect(field).toHaveValue('');
    await expect(page.locator('#compare-result')).toBeHidden();

    await field.fill('2'.repeat(100_000));
    await expect(page.locator('#compare-guard')).toBeHidden();
    await expect(page.locator('#compare-verdict')).toHaveText(COMPARE.long);
    await page.getByLabel(ADDRESS.field).fill('');
    await expect(page.locator('#address-compare')).toBeHidden();
    await page.getByLabel(ADDRESS.field).fill(SEGWIT);
    await expect(page.locator('#address-compare')).toBeVisible();
    await expect(field).toHaveValue('');
    await expect(page.locator('#compare-result')).toBeHidden();
    expect(external).toEqual([]);
});

test('an extended public key is not looked up', async ({ page }) => {
    await page.getByLabel(ADDRESS.field).fill(madeUpExtended('zpub'));
    await expect(page.locator('#address-guard')).toHaveText(ADDRESS_TEXT.extendedPublic);
    await expect(page.locator('#tool-result')).toHaveText(ADDRESS_TEXT.extendedPublicHeadline);
    await expect(page.getByRole('button', { name: ADDRESS.lookUp })).toBeDisabled();
});

test('paste fills the field from the clipboard, and the postcard prints the type with the address masked', async ({
    page,
    context,
    browserName,
}) => {
    test.skip(browserName !== 'chromium', 'Clipboard permission is Chromium only');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.evaluate((text) => navigator.clipboard.writeText(text), TAPROOT);
    await page.locator('#address-paste').click();
    await expect(page.getByLabel(ADDRESS.field)).toHaveValue(TAPROOT);
    await expect(page.locator('#tool-result')).toHaveText(ADDRESS_TEXT.headline(ADDRESS_TEXT.types.p2tr));
    await page.locator('#compare-paste').click();
    await expect(page.getByLabel(COMPARE.field)).toHaveValue(TAPROOT);
    await expect(page.locator('#compare-verdict')).toHaveText(COMPARE.same);

    const post = new URL((await page.locator('[data-share-post]').getAttribute('href')) ?? '');
    const text = post.searchParams.get('text') ?? '';
    expect(text).toContain('This is a Taproot address, typed right.');
    expect(text).not.toContain(TAPROOT);

    const download = page.waitForEvent('download');
    await page.locator('[data-share="download"]').click();
    expect((await download).suggestedFilename()).toMatch(/^plain-bitcoin-address-\d{4}-\d{2}-\d{2}\.png$/);
});
