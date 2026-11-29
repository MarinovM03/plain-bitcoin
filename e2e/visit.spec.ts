import { expect, type Page, test } from '@playwright/test';
import { VISIT } from '../src/ui/copy-visit.ts';
import { realProblems } from './console.ts';
import { FAKE_HEIGHT, fakeHeightApi } from './height-api.ts';
import { fakePriceApi, LIVE_PRICE } from './price-api.ts';

const KEY = 'plain-bitcoin:visits';
const HOUR = 60 * 60 * 1000;

const stored = (page: Page) =>
    page.evaluate((key) => {
        const text = window.localStorage.getItem(key);
        return text ? JSON.parse(text) : null;
    }, KEY);

/** A visit that began `hoursAgo`, so this page view starts a new one and compares with it. */
async function seed(page: Page, hoursAgo: number, height: number, usd: number) {
    await page.addInitScript(
        ({ key, value }) => {
            if (!window.sessionStorage.getItem('seeded')) {
                window.localStorage.setItem(key, value);
                window.sessionStorage.setItem('seeded', '1');
            }
        },
        {
            key: KEY,
            value: JSON.stringify({ visit: { at: Date.now() - hoursAgo * HOUR, height, usd }, previous: null }),
        },
    );
}

async function openHome(page: Page) {
    await page.goto('/?hero=still');
    await expect(page.locator('#status')).toHaveAttribute('data-state', 'live');
    await expect(page.locator('.now__print')).toBeEnabled();
}

test.beforeEach(async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
});

test('a first visit shows no line and keeps one mark from live readings', async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await openHome(page);
    await expect(page.locator('#now-since')).toBeHidden();
    const visits = await stored(page);
    expect(visits).toMatchObject({ visit: { height: FAKE_HEIGHT, usd: LIVE_PRICE.usd }, previous: null });
    expect(realProblems(problems)).toEqual([]);
});

test('the next visit says what changed: blocks found and the price move', async ({ page }) => {
    await seed(page, 3, FAKE_HEIGHT - 19, 75_000);
    await openHome(page);
    const line = page.locator('#now-since');
    await expect(line).toBeVisible();
    const words = line.locator('.now__since-text');
    await expect(words).toHaveText(VISIT.line(3 * HOUR, 19, LIVE_PRICE.usd / 75_000 - 1));
    await expect(words).toHaveText('Since your last visit, 3 h ago: 19 blocks found, price up 2.4%.');
    expect((await stored(page)).previous).toMatchObject({ height: FAKE_HEIGHT - 19, usd: 75_000 });

    await page.reload();
    await expect(page.locator('#status')).toHaveAttribute('data-state', 'live');
    await expect(line).toContainText('19 blocks found');
});

test('a price drop and a single block read plainly', async ({ page }) => {
    await seed(page, 50, FAKE_HEIGHT - 1, 80_000);
    await openHome(page);
    await expect(page.locator('#now-since')).toContainText(
        'Since your last visit, 2 days ago: 1 block found, price down 4%.',
    );
});

test('Forget clears the visits and keeps nothing after, and Undo turns them back on', async ({ page }) => {
    await seed(page, 3, FAKE_HEIGHT - 19, 75_000);
    await openHome(page);
    const line = page.locator('#now-since');
    await page.getByRole('button', { name: VISIT.forgetLabel }).click();
    await expect(line.locator('.now__since-text')).toHaveText(VISIT.forgotten);
    await expect(page.getByRole('button', { name: VISIT.undo })).toBeFocused();
    await expect(page.locator('#now-status')).toHaveText(VISIT.forgotten);
    expect(await stored(page)).toEqual({ off: true });

    await page.reload();
    await expect(page.locator('#status')).toHaveAttribute('data-state', 'live');
    await expect(page.locator('.now__print')).toBeEnabled();
    await expect(line).toBeHidden();
    expect(await stored(page)).toEqual({ off: true });
});

test('Undo right after Forget keeps visits again from now', async ({ page }) => {
    await seed(page, 3, FAKE_HEIGHT - 19, 75_000);
    await openHome(page);
    await page.getByRole('button', { name: VISIT.forgetLabel }).click();
    await page.getByRole('button', { name: VISIT.undo }).click();
    await expect(page.locator('#now-since')).toHaveText(VISIT.kept);
    expect(await stored(page)).toMatchObject({ visit: { height: FAKE_HEIGHT }, previous: null });
});

test('an estimate is never kept', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false });
    });
    await page.goto('/?hero=still');
    await expect(page.locator('#status')).toHaveAttribute('data-state', 'estimate');
    await page.waitForTimeout(1500);
    expect(await stored(page)).toBeNull();
    await expect(page.locator('#now-since')).toBeHidden();
});

test('home works with storage blocked, and shows no line', async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {
            get: () => {
                throw new Error('blocked');
            },
        });
    });
    await openHome(page);
    await expect(page.locator('#now-since')).toBeHidden();
    expect(problems).toEqual([]);
});
