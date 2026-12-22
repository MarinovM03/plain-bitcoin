import { expect, test } from '@playwright/test';
import { SAVED_HEADER } from '../src/data/header.ts';
import { TOOLS } from '../src/ui/copy.ts';
import { MINER_TEXT } from '../src/ui/copy-miner.ts';
import { formatWhole } from '../src/util/format.ts';
import { FAKE_HEIGHT, fakeHeaderApi, fakeHeightApi } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

test.beforeEach(async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
});

test('the miner hashes a real header on the device and checks the real block', async ({ page }) => {
    const headers = await fakeHeaderApi(page);
    await page.goto('/miner?hero=still');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS.miner.name);
    const run = page.locator('#miner-run');
    await expect(run).toBeEnabled();
    expect(headers).toHaveLength(1);
    await expect(page.locator('#header-nonce')).toHaveText(formatWhole(953641893));
    await expect(page.locator('#miner-needs')).toHaveText(MINER_TEXT.needs('78'));

    await run.click();
    await expect(run).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#miner-best')).toHaveAttribute('data-roll', /^\d+$/);
    await expect(page.locator('#miner-hash .hash-text__zeros')).not.toBeEmpty();
    await expect(page.locator('#miner-rate')).toHaveText(/H\/s$/);
    await expect(page.locator('#miner-odds')).toHaveText(/years$/);
    await run.click();
    await expect(run).toHaveAttribute('aria-pressed', 'false');
    const count = await page.locator('#miner-count').textContent();
    await page.waitForTimeout(400);
    await expect(page.locator('#miner-count')).toHaveText(count ?? '');

    await page.locator('#miner-check').click();
    await expect(page.locator('#real-hash')).toHaveText(SAVED_HEADER.hash);
    await expect(page.locator('#real-verdict')).toHaveText(MINER_TEXT.realOk('79', '78'));
    await expect(page.locator('.share-bar [data-share="print"]')).toBeEnabled();
});

test('hashes stay with the block they were made for when a newer block comes in', async ({ page }) => {
    const chain = await fakeHeightApi(page);
    const headers = await fakeHeaderApi(page);
    await page.clock.install();
    await page.goto('/miner?hero=still');
    const run = page.locator('#miner-run');
    await expect(run).toBeEnabled();
    await run.click();
    await expect(page.locator('#miner-count')).not.toHaveText('0');
    await run.click();
    const tried = (await page.locator('#miner-count').textContent()) ?? '';

    chain.height = FAKE_HEIGHT + 1;
    await page.clock.runFor(46_000);
    await expect.poll(() => headers.length).toBe(2);
    await expect(page.locator('#miner-kicker-text')).toHaveText(MINER_TEXT.kicker(formatWhole(FAKE_HEIGHT)));
    await expect(page.locator('#miner-count')).toHaveText(tried);

    await run.click();
    await expect(page.locator('#miner-kicker-text')).toHaveText(MINER_TEXT.kicker(formatWhole(FAKE_HEIGHT + 1)));
    await expect(page.locator('#miner-best')).toHaveAttribute('data-roll', /^\d+$/);
});

test('with mempool.space out of reach the miner hashes the saved block and says so', async ({ page }) => {
    await page.route(/^https:\/\/(mempool\.space|blockstream\.info)\//, (route) => route.abort());
    await page.goto('/miner?hero=still');
    await expect(page.locator('#miner-run')).toBeEnabled({ timeout: 10_000 });
    await expect(page.locator('#miner-kicker-text')).toHaveText(
        MINER_TEXT.kickerSaved(formatWhole(SAVED_HEADER.height)),
    );
    await expect(page.locator('#tool-source')).toContainText('saved');
});

test('offline, the saved block is ready at once instead of after the wait for a live one', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false });
    });
    await page.goto('/miner?hero=still');
    await expect(page.locator('#miner-run')).toBeEnabled({ timeout: 3_000 });
    await expect(page.locator('#miner-needs')).toHaveText(MINER_TEXT.needs('78'));
    await expect(page.locator('#miner-kicker-text')).toHaveText(
        MINER_TEXT.kickerSaved(formatWhole(SAVED_HEADER.height)),
    );
});

test('without a live scene the box is hidden from assistive tech and the canvas never takes a pointer', async ({
    page,
}) => {
    await fakeHeaderApi(page);
    await page.goto('/miner?hero=still');
    const stage = page.locator('.machine__stage');
    await expect(stage).toHaveAttribute('aria-hidden', 'true');
    await expect(stage.getByRole('button')).toHaveCount(0);
    const canvas = page.locator('canvas.stage-canvas');
    if ((await canvas.count()) > 0) {
        await expect(canvas).toHaveCSS('position', 'fixed');
        await expect(canvas).toHaveCSS('pointer-events', 'none');
        await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    }
});

test('each part of the live scene opens what it does, from its label, a tap on it, or the keyboard', async ({
    page,
}, info) => {
    test.skip(info.project.name !== 'desktop', 'the labels sit beside the parts on a wide screen');
    test.slow(true, 'a live scene starts slowly on a software renderer');
    await fakeHeaderApi(page);
    await page.goto('/miner?hero=scene');
    const stage = page.getByRole('group', { name: MINER_TEXT.sceneLabel });
    await expect(stage).toBeVisible({ timeout: 30_000 });
    const card = page.locator('#miner-part');
    const device = stage.getByRole('button', { name: MINER_TEXT.parts.rig.label });
    const block = stage.getByRole('button', { name: MINER_TEXT.parts.block.label });
    await expect(stage.getByRole('button', { name: MINER_TEXT.parts.tray.label })).toBeVisible();

    await device.click();
    await expect(device).toHaveAttribute('aria-expanded', 'true');
    await expect(card.getByRole('heading', { name: MINER_TEXT.parts.rig.label })).toBeVisible();
    await expect(card).toContainText(MINER_TEXT.parts.rig.body[0]);
    await expect(card).toContainText(MINER_TEXT.rigIdle);
    await page.keyboard.press('Escape');
    await expect(card).toBeHidden();
    await expect(device).toHaveAttribute('aria-expanded', 'false');

    const pin = await block.boundingBox();
    if (!pin) throw new Error('the block label has no box');
    await page.mouse.click(pin.x + pin.width / 2, pin.y + pin.height + 70);
    await expect(card.getByRole('heading', { name: MINER_TEXT.parts.block.label })).toBeVisible();
    await expect(card).toContainText(MINER_TEXT.blockIdle('78'));
    await expect(block).toHaveAttribute('aria-expanded', 'true');

    await block.click();
    await expect(card).toBeHidden();
    await device.focus();
    await page.keyboard.press('Enter');
    await card.getByRole('button', { name: MINER_TEXT.close }).click();
    await expect(card).toBeHidden();
    await expect(device).toBeFocused();
});
