import { expect, type Page, test } from '@playwright/test';
import { halvingClock } from '../src/model/halving.ts';
import { FEES, LEFT_PAGE, TOOL_PAGE, TOOLS, TX } from '../src/ui/copy.ts';
import { ADDRESS_TEXT } from '../src/ui/copy-address.ts';
import { BLOCK_TEXT } from '../src/ui/copy-block.ts';
import { CONVERT_TEXT } from '../src/ui/copy-convert.ts';
import { DCA_TEXT } from '../src/ui/copy-dca.ts';
import { FEES_TEXT } from '../src/ui/copy-fees.ts';
import { HALVING_TEXT } from '../src/ui/copy-halving.ts';
import { LEFT_TEXT } from '../src/ui/copy-left.ts';
import { POWER_TEXT } from '../src/ui/copy-power.ts';
import { QUANTUM_TEXT } from '../src/ui/copy-quantum.ts';
import { ROAD_STEPS, ROAD_TEXT } from '../src/ui/copy-road.ts';
import { STACK_TEXT } from '../src/ui/copy-stack.ts';
import { TX_TEXT } from '../src/ui/copy-tx.ts';
import { formatWhole } from '../src/util/format.ts';
import { FAKE_FEE_RANGE, FAKE_HEIGHT, FAKE_TXID, fakeHeightApi } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

test.beforeEach(async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
});

test('the halving clock counts down from the live height and lets you drag through the eras', async ({ page }) => {
    await page.goto('/halving?hero=still');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS.halving.name);
    const clock = halvingClock(FAKE_HEIGHT, Date.now(), null);
    await expect(page.locator('#halving-blocks')).toHaveAttribute('data-roll', formatWhole(clock.blocks));
    await expect(page.locator('#halving-eras tr')).toHaveCount(9);
    await expect(page.locator('#halving-eras .era-table__now')).toHaveCount(1);
    await expect(page.locator('#halving-eras tr').first()).toContainText('2012');

    const scrub = page.locator('#halving-scrub');
    await scrub.fill('0');
    await expect(page.locator('#halving-scrub-line')).toContainText('Block 0: 50 BTC a block');
    await page.locator('#halving-now').click();
    await expect(page.locator('#halving-now')).toBeHidden();
    await expect(page.locator('.share-bar [data-share="print"]')).toBeEnabled();
});

test('following a transaction places it in the waiting line, and only after a tap', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (request) => asked.push(request.url()));
    await page.goto('/tx?hero=still');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS.tx.name);
    await expect(page.locator('#tx-line li')).toHaveCount(3);
    expect(asked.some((url) => url.includes('/api/tx/'))).toBe(false);

    await page.locator('#tx-id').fill('not a txid');
    await page.getByRole('button', { name: TX.follow }).click();
    await expect(page.locator('#tx-sentence')).toHaveText(TX_TEXT.invalid);

    await page.getByRole('button', { name: TX.pick }).click();
    await expect(page.locator('#tx-id')).toHaveValue(FAKE_TXID);
    await expect(page.locator('#tx-rate')).toHaveAttribute('data-roll', '2.5');
    await expect(page.locator('#tx-sentence')).toHaveText(TX_TEXT.away('2'));
    await expect(page.locator('#tx-line .line-list__mine')).toHaveCount(1);
    await expect(page.locator('.share-bar [data-share="print"]')).toBeEnabled();
});

test('a transaction mempool.space does not know says so plainly', async ({ page }) => {
    await page.goto('/tx?hero=still');
    await page.locator('#tx-id').fill('f'.repeat(64));
    await page.getByRole('button', { name: TX.follow }).click();
    await expect(page.locator('#tx-sentence')).toHaveText(TX_TEXT.notFound);
});

test('a private key or seed pasted as a transaction id is cleared and never sent', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (request) => asked.push(request.url()));
    await page.goto('/tx?hero=still');
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'tx');
    await expect(page.locator('#tx-warning')).toHaveText(TX.warning);
    const field = page.locator('#tx-id');
    for (const secret of [`K${'x'.repeat(51)}`, `xprv${'a'.repeat(107)}`, `${'abandon '.repeat(11)}about`]) {
        await field.fill('');
        await field.fill(secret);
        await expect(field).toHaveValue('');
        await expect(page.locator('#tx-sentence')).toHaveText(TX_TEXT.secret);
    }
    await page.getByRole('button', { name: TX.follow }).click();
    await expect(page.locator('#tx-sentence')).toHaveText(TX_TEXT.invalid);
    expect(asked.some((url) => url.includes('/api/tx/'))).toBe(false);
});

test('asking about another transaction clears the last answer, and a refresh does not bring it back', async ({
    page,
}) => {
    await page.clock.install();
    await page.goto('/tx?hero=still');
    await expect(page.locator('main[data-ready="tx"]')).toBeAttached();
    await page.getByRole('button', { name: TX.pick }).click();
    await expect(page.locator('#tx-rate')).toHaveAttribute('data-roll', '2.5');
    await page.locator('#tx-id').fill('f'.repeat(64));
    await page.getByRole('button', { name: TX.follow }).click();
    await expect(page.locator('#tx-sentence')).toHaveText(TX_TEXT.notFound);
    const cleared = async () => {
        await expect(page.locator('#tx-rate')).toHaveAttribute('data-roll', '—');
        await expect(page.locator('#tx-hash')).toBeHidden();
        await expect(page.locator('.share-bar [data-share="print"]')).toBeDisabled();
        await expect(page.locator('#tx-line .line-list__mine')).toHaveCount(0);
    };
    await cleared();
    await page.clock.runFor(31_000);
    await expect(page.locator('#tx-sentence')).toHaveText(TX_TEXT.notFound);
    await cleared();
});

test('a background refresh that fails leaves the followed transaction standing', async ({ page }) => {
    await page.clock.install();
    await page.goto('/tx?hero=still');
    await expect(page.locator('main[data-ready="tx"]')).toBeAttached();
    await page.getByRole('button', { name: TX.pick }).click();
    await expect(page.locator('#tx-sentence')).toHaveText(TX_TEXT.away('2'));
    let failed = 0;
    // Later than the waiting line's own refresh, so its answer cannot hide the failure.
    await page.route(/\/api\/tx\//, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 400));
        await route.abort();
        failed += 1;
    });
    await page.clock.runFor(31_000);
    await expect.poll(() => failed).toBe(1);
    await page.waitForTimeout(200);
    await expect(page.locator('#tx-sentence')).toHaveText(TX_TEXT.away('2'));
});

test('Bitcoin left zooms the stack from all 21 million to the cube being mined', async ({ page }) => {
    await page.goto('/left?hero=still');
    await expect(page.locator('main[data-ready="left"]')).toBeAttached();
    const zoom = page.locator('#left-zoom');
    await zoom.fill('100');
    await expect(page.locator('#left-zoom-line')).toHaveText(LEFT_TEXT.zoomNow);
    await zoom.fill('0');
    await expect(page.locator('#left-zoom-line')).toHaveText(LEFT_PAGE.zoomAll);
});

test('each part of the Bitcoin left stack opens what it means, with the live numbers', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the labels sit beside the parts on a wide screen');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await page.goto('/left?hero=scene');
    const stage = page.getByRole('group', { name: LEFT_TEXT.sceneLabel });
    await expect(stage).toBeVisible({ timeout: 30_000 });
    const card = page.locator('#wall-part');
    const now = stage.getByRole('button', { name: LEFT_TEXT.parts.now.label });
    await expect(stage.getByRole('button', { name: LEFT_TEXT.parts.mined.label })).toBeVisible();
    await expect(stage.getByRole('button', { name: LEFT_TEXT.parts.left.label })).toBeVisible();

    await now.click();
    await expect(card.getByRole('heading', { name: LEFT_TEXT.parts.now.label })).toBeVisible();
    await expect(card).toContainText(LEFT_TEXT.parts.now.body[0]);
    await expect(card.locator('.part-card__now')).toHaveText(/^\d+\.\d% full\. At 3\.125 BTC a block/);
    await page.keyboard.press('Escape');
    await expect(card).toBeHidden();
    await expect(now).toHaveAttribute('aria-expanded', 'false');
});

test('the transaction dock labels its parts, and your transaction only once one is followed', async ({
    page,
}, info) => {
    test.skip(info.project.name !== 'desktop', 'the labels sit beside the parts on a wide screen');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await page.goto('/tx?hero=scene');
    const stage = page.getByRole('group', { name: TX_TEXT.sceneLabel });
    await expect(stage).toBeVisible({ timeout: 30_000 });
    const card = page.locator('#queue-part');
    const yours = stage.getByRole('button', { name: TX_TEXT.parts.yours.label });
    await expect(yours).toBeHidden();

    await stage.getByRole('button', { name: TX_TEXT.parts.next.label }).click();
    await expect(card.getByRole('heading', { name: TX_TEXT.parts.next.label })).toBeVisible();
    await expect(card.locator('.part-card__now')).toHaveText(/^From [\d.]+ sat\/vB, [\d,]+ transactions, \d+% full\.$/);
    await card.getByRole('button', { name: TX_TEXT.close }).click();
    await expect(card).toBeHidden();

    await page.getByRole('button', { name: TX.pick }).click();
    await expect(page.locator('#tx-sentence')).toHaveText(TX_TEXT.away('2'));
    await yours.click();
    await expect(card.locator('.part-card__now')).toHaveText(TX_TEXT.yoursNow('2.5', TX_TEXT.away('2')));
});

test('the halving clock names its parts, and the finished eras only once there are some', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the labels sit beside the parts on a wide screen');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await page.goto('/halving?hero=scene');
    const stage = page.getByRole('group', { name: HALVING_TEXT.sceneLabel });
    await expect(stage).toBeVisible({ timeout: 30_000 });
    const now = page.locator('#halving-part .part-card__now');
    const done = stage.getByRole('button', { name: HALVING_TEXT.parts.done.label });
    const later = stage.getByRole('button', { name: HALVING_TEXT.parts.later.label });

    await done.click();
    await expect(now).toHaveText(HALVING_TEXT.doneNow('4', '93.8%'));
    await stage.getByRole('button', { name: HALVING_TEXT.parts.next.label }).click();
    const { blocks } = halvingClock(FAKE_HEIGHT, Date.now(), null);
    await expect(now).toHaveText(HALVING_TEXT.nextNow(formatWhole(blocks), '1.5625 BTC'));

    await page.locator('#halving-scrub').fill('0');
    await expect(done).toBeHidden();
    await expect(now).toHaveText(HALVING_TEXT.nextNow('210,000', '25 BTC'));
    await page.locator('#halving-scrub').fill('1890');
    await expect(done).toBeVisible();
    await expect(later).toBeHidden();
});

test('the converter counts the amount out in coins and says what one is worth', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the labels sit beside the parts on a wide screen');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await page.goto('/convert?hero=scene');
    const stage = page.getByRole('group', { name: CONVERT_TEXT.sceneLabel });
    await expect(stage).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#convert-point')).toBeVisible();
    await expect(page.locator('#convert-point')).toHaveText(CONVERT_TEXT.point('100 sats'));
    const now = page.locator('#sats-part .part-card__now');
    const coins = stage.getByRole('button', { name: CONVERT_TEXT.parts.coins.label });

    await coins.click();
    await expect(now).toHaveText('1,000 coins of 100 sats');
    await page.locator('#convert-sats').fill('1');
    await expect(now).toHaveText('1 coin of 1 sat');
    await stage.getByRole('button', { name: CONVERT_TEXT.parts.money.label }).click();
    await page.locator('#convert-btc').fill('1');
    await expect(now).toHaveText('$76,777.00 at $76,777.00 for 1 BTC');
    await page.locator('#convert-btc').fill('');
    await expect(coins).toBeHidden();
    await expect(now).toBeHidden();
});

test('the crate names its parts, and the fees only when somebody reported them', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the labels sit beside the parts on a wide screen');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await page.goto('/block?hero=scene');
    const stage = page.getByRole('group', { name: BLOCK_TEXT.sceneLabel });
    await expect(stage).toBeVisible({ timeout: 30_000 });
    const now = page.locator('#crate-part .part-card__now');
    const part = (id: keyof typeof BLOCK_TEXT.parts) => stage.getByRole('button', { name: BLOCK_TEXT.parts[id].label });

    await part('payments').click();
    await expect(now).toHaveText(/^[\d,]+ transactions, (one|\d) to a cube\. [\d.]+% of the space used\.$/);
    await part('best').click();
    await expect(now).toHaveText(`${FAKE_FEE_RANGE.at(-2)} to 141 sat/vB`);
    await part('coins').click();
    await expect(now).toHaveText(BLOCK_TEXT.coinsNow('3.125 BTC', '0.01 BTC'));
    await part('fees').click();
    await expect(now).toHaveText(/^0\.0363631 BTC, 1\.2% of the reward\.$/);

    await page.route(/^https:\/\/mempool\.space\/api\/v1\/blocks\//, (route) => route.abort());
    await page.reload();
    await expect(part('coins')).toBeVisible({ timeout: 30_000 });
    await expect(part('fees')).toBeHidden();
    await expect(part('best')).toBeHidden();
});

test('the parcel counter prices each wait in coins of one size', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the labels sit beside the parts on a wide screen');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await page.goto('/fees?hero=scene');
    const stage = page.getByRole('group', { name: FEES_TEXT.sceneLabel });
    await expect(stage).toBeVisible({ timeout: 30_000 });
    const now = page.locator('#parcel-part .part-card__now');

    await stage.getByRole('button', { name: FEES_TEXT.parts.parcel.label }).click();
    await expect(now).toHaveText('About 141 virtual bytes.');
    await stage.getByRole('button', { name: FEES_TEXT.parts.next.label }).click();
    await expect(now).toHaveText('564 sats at 4 sat/vB. One coin here is 20 sats.');
    await stage.getByRole('button', { name: FEES_TEXT.parts.noRush.label }).click();
    await expect(now).toHaveText('141 sats at 1 sat/vB. One coin here is 20 sats.');
    await page.getByLabel(FEES.inputs, { exact: true }).fill('3');
    await expect(now).toHaveText('277 sats at 1 sat/vB. One coin here is 50 sats.');
    await page.getByLabel(FEES.inputs, { exact: true }).fill('');
    await expect(now).toHaveText('141 sats at 1 sat/vB. One coin here is 20 sats.');
});

const SEGWIT = 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq';
const TAPROOT = 'bc1p5d7rjq7g6rdk2yhzks9smlaqtedr4dekq08ge8ztwac72sfr9rusxg3297';

test('the letter tray names the parts of the typed address, and a checksum that does not add up', async ({
    page,
}, info) => {
    test.skip(info.project.name !== 'desktop', 'the labels sit beside the parts on a wide screen');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await page.goto('/address?hero=scene');
    const stage = page.getByRole('group', { name: ADDRESS_TEXT.tray.sceneLabel });
    await expect(page.locator(':root')).toHaveAttribute('data-scene', 'live', { timeout: 30_000 });
    const part = (id: keyof typeof ADDRESS_TEXT.tray.parts) =>
        stage.getByRole('button', { name: ADDRESS_TEXT.tray.parts[id].label });
    await expect(part('start')).toBeHidden();

    await page.locator('#address-input').fill(SEGWIT);
    const now = page.locator('#tray-part .part-card__now');
    const words = ADDRESS_TEXT.parts;
    await part('start').click();
    await expect(now).toHaveText(
        `${words.hrp(ADDRESS_TEXT.networks.mainnet)}. ${words.separator}. ${words.version(0)}.`,
    );
    await part('checksum').click();
    await expect(now).toHaveText(`${words.checksum(ADDRESS_TEXT.encodings.bech32)}.`);

    await page.locator('#address-input').fill(`${SEGWIT.slice(0, -1)}p`);
    await expect(now).toHaveText(new RegExp(`^${words.checksumBad}\\.`));
    await page.locator('#address-input').fill('1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2');
    await expect(part('checksum')).toBeHidden();
    await expect(part('body')).toBeVisible();
});

test('the key cases open the public key shutter only when the key is on chain', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the labels sit beside the parts on a wide screen');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await page.goto('/quantum?hero=scene');
    const stage = page.getByRole('group', { name: QUANTUM_TEXT.vault.sceneLabel });
    await expect(stage).toBeVisible({ timeout: 30_000 });
    const now = page.locator('#vault-part .part-card__now');
    await stage.getByRole('button', { name: QUANTUM_TEXT.vault.parts.public.label }).click();
    await expect(now).toBeHidden();
    await page.locator('#quantum-input').fill(SEGWIT);
    await expect(now).toHaveText(QUANTUM_TEXT.vault.now.hidden);
    await page.locator('#quantum-input').fill(TAPROOT);
    await expect(now).toHaveText(QUANTUM_TEXT.vault.now.shown);
});

test('a tap on a post of the road opens that step', async ({ page }) => {
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await page.goto('/road?hero=scene');
    await expect(page.locator(':root')).toHaveAttribute('data-scene', 'live', { timeout: 30_000 });
    const step = 5;
    await page
        .locator('[data-machine="trail"]')
        .evaluate(
            (stage, part) => stage.dispatchEvent(new CustomEvent('scene-part', { detail: part })),
            `step-${step}`,
        );
    await expect(page.locator('#road-count')).toHaveText(ROAD_TEXT.story.count(step + 1, ROAD_STEPS.length));
    await expect(page).toHaveURL(new RegExp(`#${ROAD_STEPS[step]?.id}$`));
});

test('the shelf keeps the boxes the cash still buys and counts the ones it lost', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the labels sit beside the parts on a wide screen');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await page.goto('/power?hero=scene');
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'power');
    await page.getByRole('button', { name: TOOL_PAGE.views.scene }).click();
    const stage = page.getByRole('group', { name: POWER_TEXT.shelf.sceneLabel });
    await expect(stage).toBeVisible({ timeout: 30_000 });
    const now = page.locator('#shelf-part .part-card__now');
    await stage.getByRole('button', { name: POWER_TEXT.shelf.parts.now.label }).click();
    await expect(now).toHaveText(/^Today the same cash buys \d+ of the 100 boxes\.$/);
    const kept = Number((await now.textContent())?.match(/\d+/)?.[0]);
    await stage.getByRole('button', { name: POWER_TEXT.shelf.parts.lost.label }).click();
    await expect(now).toHaveText(POWER_TEXT.shelf.lost(100 - kept, '2015'));
    await page.locator('#power-amount').fill('');
    await expect(now).toBeHidden();
});

test('the safe counts the stack in converter coins and shows its worth', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the labels sit beside the parts on a wide screen');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await page.goto('/stack?hero=scene');
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'stack');
    await page.getByRole('button', { name: TOOL_PAGE.views.scene }).click();
    const stage = page.getByRole('group', { name: STACK_TEXT.safe.sceneLabel });
    await expect(stage).toBeVisible({ timeout: 30_000 });
    await page.locator('#stack-amount').fill('0.25');
    const now = page.locator('#safe-part .part-card__now');
    await stage.getByRole('button', { name: STACK_TEXT.safe.parts.coins.label }).click();
    await expect(now).toHaveText(STACK_TEXT.safe.coin('100,000'));
    await stage.getByRole('button', { name: STACK_TEXT.safe.parts.value.label }).click();
    await expect(now).toHaveText(
        STACK_TEXT.safe.worth((await page.locator('#tool-result-figure').textContent()) ?? ''),
    );
    await page.locator('#stack-amount').fill('');
    await expect(stage.getByRole('button', { name: STACK_TEXT.safe.parts.coins.label })).toBeHidden();
});

test('the columns read the plan the chart draws', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the labels sit beside the parts on a wide screen');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await page.goto('/dca?hero=scene');
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'dca');
    await page.getByRole('button', { name: TOOL_PAGE.views.scene }).click();
    const stage = page.getByRole('group', { name: DCA_TEXT.columns.sceneLabel });
    await expect(stage).toBeVisible({ timeout: 30_000 });
    const now = page.locator('#columns-part .part-card__now');
    await stage.getByRole('button', { name: DCA_TEXT.columns.parts.worth.label }).click();
    await expect(now).toHaveText(DCA_TEXT.columns.worth((await page.locator('#dca-worth').textContent()) ?? ''));
    await stage.getByRole('button', { name: DCA_TEXT.columns.parts.cash.label }).click();
    await expect(now).toHaveText(DCA_TEXT.columns.cash((await page.locator('#dca-invested').textContent()) ?? ''));
});

/** A busy browser can report a box as hidden and then shown in a single call. */
async function reportInOneGo(page: Page): Promise<void> {
    await page.addInitScript(() => {
        const Native = window.IntersectionObserver;
        window.IntersectionObserver = class extends Native {
            constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
                super((entries, observer) => {
                    const [first] = entries;
                    if (!first) return;
                    const hidden = { isIntersecting: false, target: first.target } as IntersectionObserverEntry;
                    callback([hidden, ...entries], observer);
                }, options);
            }
        };
    });
}

test('a scene still loads when its box is reported hidden and shown in one go', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the same code runs at every size');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await reportInOneGo(page);
    await page.goto('/dca?hero=scene');
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'dca');
    await page.getByRole('button', { name: TOOL_PAGE.views.scene }).click();
    await expect(page.locator('.views .machine__stage')).toHaveAttribute('data-scene', 'live', { timeout: 30_000 });
});

test('the miner tile still hashes when it is reported hidden and shown in one go', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the same code runs at every size');
    await reportInOneGo(page);
    await page.goto('/?hero=still');
    await page.locator('[data-machine="miner"]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-fact="miner"]')).toHaveAttribute('data-roll', /^\d[\d,]*$/);
});

test('the chart shows first, and the switch puts the scene in its box until Chart is picked again', async ({
    page,
}) => {
    test.slow(true, 'a live scene starts slowly on a software renderer');
    const chartButton = page.getByRole('button', { name: TOOL_PAGE.views.chart });
    const sceneButton = page.getByRole('button', { name: TOOL_PAGE.views.scene });
    for (const route of ['power', 'stack', 'dca']) {
        await page.goto(`/${route}?hero=scene`);
        await expect(page.locator('main')).toHaveAttribute('data-ready', route);
        const chart = page.locator('.views .picture');
        const stage = page.locator('.views .machine__stage');
        await expect(chart).toBeVisible();
        await expect(stage).toBeHidden();
        await expect(chartButton).toHaveAttribute('aria-pressed', 'true');
        const chartHeight = (await chart.boundingBox())?.height ?? 0;
        await sceneButton.click();
        await expect(sceneButton).toHaveAttribute('aria-pressed', 'true');
        await expect(stage).toHaveAttribute('data-scene', 'live', { timeout: 30_000 });
        await expect(chart).toBeHidden();
        const box = await page.locator('.views__box').boundingBox();
        const scene = await stage.boundingBox();
        expect(box && scene).toBeTruthy();
        if (!box || !scene) continue;
        expect(Math.abs(scene.y - box.y)).toBeLessThan(2);
        expect(Math.abs(scene.width - box.width)).toBeLessThan(2);
        expect(scene.height).toBeGreaterThanOrEqual(Math.min(chartHeight, 300) - 2);
        await chartButton.click();
        await expect(chart).toBeVisible();
        await expect(stage).toBeHidden();
    }
});

test('the 3D choice holds from one of these pages to the next', async ({ page }) => {
    await page.goto('/power?hero=scene');
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'power');
    await page.getByRole('button', { name: TOOL_PAGE.views.scene }).click();
    await page.evaluate(() => {
        history.pushState(null, '', '/dca');
        dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'dca');
    await expect(page.locator('.views')).toHaveAttribute('data-view', 'scene');
    await expect(page.locator('.views__button[data-view="scene"]')).toHaveAttribute('aria-pressed', 'true');
});

test('a tool with a scene still draws its chart, on a sideways phone too', async ({ page }) => {
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await page.setViewportSize({ width: 844, height: 390 });
    for (const route of ['block', 'difficulty', 'fees', 'address', 'quantum', 'road']) {
        await page.goto(`/${route}?hero=scene`);
        await expect(page.locator(':root')).toHaveAttribute('data-scene', 'live', { timeout: 30_000 });
        const chart = page.locator('#picture-plot > svg.gauge-svg');
        await expect(chart).toBeVisible();
        expect((await chart.boundingBox())?.height).toBeGreaterThan(150);
    }
});

test('on a sideways phone the switch sits in the chart box and the whole chart fits inside it', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    for (const route of ['power', 'stack', 'dca']) {
        await page.goto(`/${route}?hero=scene`);
        await expect(page.locator('main')).toHaveAttribute('data-ready', route);
        await expect(page.locator('.views__switch')).toBeVisible();
        const frame = await page.locator('.views .picture').boundingBox();
        const chart = await page.locator('#picture-plot > svg.gauge-svg').boundingBox();
        const views = await page.locator('.views').boundingBox();
        expect(frame && chart && views, route).toBeTruthy();
        if (!frame || !chart || !views) continue;
        expect(frame.y, route).toBe(views.y);
        expect(chart.y + chart.height, route).toBeLessThanOrEqual(frame.y + frame.height);
        expect(frame.y + frame.height, route).toBeLessThanOrEqual(390);
    }
});

test('without a scene, the chart keeps its place and no empty box is left', async ({ page }) => {
    for (const route of ['block', 'difficulty', 'fees', 'address', 'quantum', 'road', 'power', 'stack', 'dca']) {
        await page.goto(`/${route}?hero=still`);
        await expect(page.locator('#picture-plot > svg.gauge-svg')).toBeVisible();
        await expect(page.locator('.machine__stage')).toBeHidden();
        await expect(page.locator('.views__switch')).toHaveCount(['power', 'stack', 'dca'].includes(route) ? 1 : 0);
        await expect(page.locator('.views__switch')).toBeHidden();
    }
});
