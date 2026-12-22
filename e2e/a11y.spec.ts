import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { TOOL_IDS } from '../src/tools/index.ts';
import { FOOTER, HOME, NAV, SITE_NAME, STATUS, TOOLS } from '../src/ui/copy.ts';
import { TABLE } from '../src/ui/copy-table.ts';
import { formatWhole } from '../src/util/format.ts';
import { fakeDayBlockApi } from './day-block-api.ts';
import { FAKE_HEIGHT, fakeHeaderApi, fakeHeightApi } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

const ROUTES = ['', ...TOOL_IDS] as const;
const TILE_ORDER = [
    'miner',
    'fees',
    'tx',
    'halving',
    'difficulty',
    'block',
    'left',
    'stack',
    'convert',
    'dca',
    'power',
    'address',
    'quantum',
    'road',
] as const;
const NOW_ORDER = ['block', 'price', 'fees', 'halving', 'left', 'stack', 'quantum'] as const;
const TAPROOT = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0';
const SIZES = [
    [360, 740],
    [360, 780],
    [390, 844],
    [844, 390],
    [720, 450],
    [1440, 900],
] as const;

/** The tiles fade in on entry and the menu's rows as it opens; contrast is judged once they have settled. */
async function settled(page: Page) {
    await page.waitForFunction(() =>
        document
            .getAnimations()
            .every(
                (animation) =>
                    !(animation instanceof CSSAnimation) ||
                    !['rise', 'menu-in', 'menu-item'].includes(animation.animationName) ||
                    animation.playState === 'finished',
            ),
    );
}

async function open(page: Page, route: string) {
    await page.goto(`/${route}?hero=still`);
    if (route === 'address') await page.locator('#address-input').fill(TAPROOT);
    if (route === 'quantum') await page.locator('#quantum-input').fill(TAPROOT);
    if (route === 'road') await expect(page.locator('main')).toHaveAttribute('data-ready', route);
    if (route === 'road') {
        await fakeDayBlockApi(page);
        await page.locator('[data-day="2009-01-03"]').click();
        await page.locator('#road-find').click();
        await expect(page.locator('#road-found')).toBeVisible();
        await page.locator('.road-all__summary').click();
        await expect(page.locator('.road-row[data-step]').first()).toBeVisible();
        await page.evaluate(() => window.scrollTo(0, 0));
    }
    if (route === 'miner') {
        await page.locator('#miner-run').click();
        await expect(page.locator('#miner-best')).toHaveAttribute('data-roll', /^\d+$/);
        await page.locator('#miner-run').click();
    }
    if (route !== '' && route !== 'left' && route !== 'tx')
        await expect(page.locator('[data-share="print"]')).toBeEnabled();
    if (route === 'left') await expect(page.locator('#left-note')).not.toBeEmpty();
    const live = route === '' || route === 'miner' || route === 'left' || route === 'convert';
    if (live) await expect(page.locator('#status')).toHaveAttribute('data-state', 'live');
    await settled(page);
}

test.beforeEach(async ({ page }) => {
    await fakeHeightApi(page);
    await fakeHeaderApi(page);
    await fakePriceApi(page);
});

for (const route of ROUTES) {
    test(`#/${route} passes axe (WCAG 2.2 AA)`, async ({ page }) => {
        await open(page, route);
        const results = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
            .analyze();
        expect(
            results.violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`),
        ).toEqual([]);
    });
}

test('home passes axe with the Machines menu open', async ({ page }) => {
    await open(page, '');
    await page.getByRole('button', { name: NAV.menu }).click();
    await expect(page.locator('#machines')).toBeVisible();
    await settled(page);
    const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
    expect(results.violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual(
        [],
    );
});

for (const route of ['power', 'dca', 'stack', 'fees', 'block', 'difficulty', 'quantum', 'road', 'address'] as const) {
    test(`#/${route} puts the picture's numbers in a table for screen readers`, async ({ page }) => {
        await open(page, route);
        const table = page.getByRole('table', { name: TABLE.caption });
        await expect(table).toHaveCount(1);
        expect(await table.getByRole('row').count()).toBeGreaterThan(2);
        await expect(table.getByRole('columnheader').first()).not.toBeEmpty();
        await expect(table.getByRole('rowheader').first()).not.toBeEmpty();
        // The table is rebuilt on every repaint of the picture, so it is measured once a live copy holds still.
        await expect
            .poll(async () => (await page.locator('.picture__data').boundingBox())?.width ?? Number.NaN)
            .toBeLessThanOrEqual(1);
    });
}

test('a picture builds only when its shape changes, all on one clock, and never with reduced motion', async ({
    page,
}) => {
    const svg = page.locator('#picture-plot svg');
    const duration = (selector: string) =>
        page
            .locator(selector)
            .first()
            .evaluate((node) => getComputedStyle(node).animationDuration);
    const picture = page.locator('.picture');
    const settledOnLivePrice = async () => {
        await expect(page.locator('#tool-result-label')).toContainText('mempool.space');
        await expect
            .poll(async () => (await picture.getAttribute('data-settled')) === (await picture.getAttribute('data-rev')))
            .toBe(true);
        return Number(await picture.getAttribute('data-settled'));
    };
    await page.goto('/power?hero=still');
    await settledOnLivePrice();
    await expect(svg).not.toHaveClass(/is-build/);
    await page.getByLabel('Amount', { exact: true }).fill('250000');
    await expect(svg).toHaveClass(/is-build--grow/);
    expect(await duration('#picture-plot .gauge-body > rect.g-col')).toBe('0.64s');
    expect(await duration('#picture-plot .gauge-body > text')).toBe('0.256s');
    await expect(svg).not.toHaveClass(/is-build/);

    await page.goto('/dca?hero=still');
    const painted = await settledOnLivePrice();
    await expect(svg).not.toHaveClass(/is-build--draw/);
    await page.locator('[data-preset="fiveYears"]').click();
    await expect(svg).toHaveClass(/is-build--draw/);
    expect(await duration('#picture-plot .gauge-body')).toBe('0.64s');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('[data-preset="oneYear"]').click();
    await expect(picture).toHaveAttribute('data-settled', String(painted + 2));
    await expect(svg).not.toHaveClass(/is-build/);
});

test('no route scrolls sideways at phone, landscape, 200% zoom or desktop sizes', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Viewport sweep runs once, on desktop');
    test.setTimeout(180_000);
    for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        for (const route of ROUTES) {
            await open(page, route);
            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            );
            expect(overflow, `#/${route} at ${width}x${height}`).toBe(0);
        }
    }
});

test('the keyboard reaches every tool from home in reading order and lands on its heading', async ({
    page,
    isMobile,
}) => {
    test.skip(isMobile, 'Keyboard path is checked on desktop');
    await open(page, '');
    await expect(page.locator('.now__print')).toBeEnabled();
    const order: string[] = [];
    const expected = [
        SITE_NAME,
        NAV.menu,
        STATUS.block(formatWhole(FAKE_HEIGHT)),
        'mempool.space',
        `${FOOTER.handle} ↗`,
        HOME.today,
        ...NOW_ORDER.map((key) => HOME.now[key].label),
        ...TILE_ORDER.map((id) => TOOLS[id].name),
    ];
    for (let step = 0; step < expected.length; step++) {
        await page.keyboard.press('Tab');
        order.push(
            await page.evaluate(() => {
                const active = document.activeElement;
                const text =
                    active?.querySelector('.tile__name, .now__label')?.textContent ?? active?.textContent ?? '';
                return text.trim().replace(/ \d\d:\d\d UTC$/, '');
            }),
        );
    }
    expect(order).toEqual(expected);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS[TILE_ORDER.at(-1) ?? 'address'].name);
});

test('reduced motion turns every transition off', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, '');
    expect(
        await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--duration')),
    ).toMatch(/^0m?s$/);
});
