import { expect, type Page, test } from '@playwright/test';
import { SATS_PER_BTC, supplyAt } from '../src/model/supply.ts';
import { TOOL_IDS } from '../src/tools/index.ts';
import { FOOTER, HOME, pageTitle, ROUTE, SITE_NAME, TOOLS } from '../src/ui/copy.ts';
import { PRIVATE } from '../src/ui/copy-info.ts';
import { formatWhole } from '../src/util/format.ts';
import { realProblems } from './console.ts';
import { FAKE_HEIGHT, fakeHeightApi, isApiRequest } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

test.beforeEach(async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
});

function watchPage(page: Page) {
    const problems: string[] = [];
    page.on('console', (message) => {
        if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
    });
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('request', (request) => {
        const { hostname } = new URL(request.url());
        if (hostname !== 'localhost' && !isApiRequest(request.url()))
            problems.push(`external request: ${request.url()}`);
    });
    return problems;
}

async function horizontalOverflow(page: Page): Promise<number> {
    return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

test('home shows the shell, the headline and every tool as a plain row, in order', async ({ page }) => {
    const problems = watchPage(page);
    await page.goto('/');

    await expect(page).toHaveTitle(SITE_NAME);
    await expect(page.getByRole('link', { name: SITE_NAME })).toHaveAttribute('href', '/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(HOME.headline);
    const left = formatWhole(Math.floor(supplyAt(FAKE_HEIGHT).left / SATS_PER_BTC));
    await expect(page.locator('[data-fact="left"]')).toHaveAttribute('data-roll', left);
    await expect(page.locator('[data-fact="convert"]')).toHaveAttribute('data-roll', '1,302');
    await expect(page.locator('[data-fact="dca"]')).toHaveAttribute('data-roll', '65,124');
    await expect(page.locator('[data-fact="power"]')).toHaveAttribute('data-roll', /^\$\d+(\.\d{2})?$/);
    // The miner tile hashes only while it is on screen.
    await page.locator('[data-machine="miner"]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-fact="miner"]')).toHaveAttribute('data-roll', /^\d[\d,]*$/);
    await expect(page.locator('[data-fact="address"]')).toHaveText(HOME.facts.address.figure);
    await expect(page.locator('.tile__unit')).toHaveCount(TOOL_IDS.length);
    await expect(page.locator('.tile__name').first()).toHaveText(TOOLS.miner.name);
    await expect(page.getByText(FOOTER.privacy)).toBeVisible();

    for (const row of await page.locator('.tile__link').all()) {
        const box = await row.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(44);
    }

    const intro = await page.locator('.intro').boundingBox();
    await page.waitForTimeout(500);
    expect(await page.locator('.intro').boundingBox()).toEqual(intro);

    expect(await horizontalOverflow(page)).toBe(0);
    expect(realProblems(problems)).toEqual([]);
});

for (const id of TOOL_IDS) {
    test(`#/${id} loads its frame without overflow`, async ({ page }) => {
        const problems = watchPage(page);
        await page.goto(`/${id}`);

        await expect(page).toHaveTitle(pageTitle(TOOLS[id].name));
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS[id].name);
        const machine = id === 'miner' || id === 'halving' || id === 'tx' || id === 'left';
        if (!machine) await expect(page.locator('.tool__description')).toHaveText(TOOLS[id].description);
        await expect(page.locator('.privacy-line', { hasText: TOOLS[id].privacy })).toBeVisible();
        const info = page.locator('details.info');
        await expect(info).toHaveCount(1);
        await info.locator('summary').click();
        await expect(info.locator('.info__private')).toHaveText(`${PRIVATE} ${TOOLS[id].privacy}`);
        expect(await info.locator('.info__list li').count()).toBeGreaterThanOrEqual(3);
        await expect(page.locator('.share-bar button')).toHaveCount(2);
        await expect(page.locator('.share-bar [data-share-post]')).toHaveCount(1);
        for (const button of await page.locator('.share-bar button').all()) {
            if (!['address', 'quantum', 'birth', 'flags', 'miner', 'tx'].includes(id))
                await expect(button).toBeEnabled();
            else await expect(button).toBeDisabled();
        }
        await expect(page.locator('#picture-plot')).toHaveCount(
            ['power', 'dca', 'address', 'fees', 'stack', 'block', 'difficulty', 'quantum', 'birth'].includes(id)
                ? 1
                : 0,
        );
        const answer = id === 'miner' || id === 'halving' || id === 'tx' ? '.miner-answer__figure' : '.result__figure';
        await expect(page.locator(answer)).toBeVisible();

        expect(await horizontalOverflow(page)).toBe(0);
        expect(realProblems(problems)).toEqual([]);
    });
}

test('tapping a row opens the tool, focuses and announces it; back and forward work', async ({ page }) => {
    const problems = watchPage(page);
    await page.goto('/');

    await page.locator('.tile__link[href="/convert"]').click();
    await expect(page).toHaveURL(/\/convert$/);
    await expect(page).toHaveTitle(pageTitle(TOOLS.convert.name));
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toHaveText(TOOLS.convert.name);
    await expect(heading).toBeFocused();
    await expect(page.locator('#announcer')).toHaveText(pageTitle(TOOLS.convert.name));
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    await page.goBack();
    await expect(page).toHaveTitle(SITE_NAME);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(HOME.headline);

    await page.goForward();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS.convert.name);

    await page.getByRole('link', { name: SITE_NAME }).click();
    await expect(page).toHaveURL(/:\d+\/$/);
    expect(realProblems(problems)).toEqual([]);
});

test('an unknown route goes home with one quiet note', async ({ page }) => {
    await page.goto('/nowhere');
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(page.locator('main').getByText(ROUTE.notFound)).toHaveCount(1);
    await expect(page.locator('#announcer')).toHaveText(ROUTE.notFound);

    await page.locator('.tile__link').first().click();
    await expect(page.locator('main').getByText(ROUTE.notFound)).toHaveCount(0);

    await page.goto('/POWER');
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(page.locator('main').getByText(ROUTE.notFound)).toBeVisible();
});

test('amount fields group thousands without moving the caret', async ({ page }) => {
    await page.goto('/power');
    const amount = page.getByLabel('Amount', { exact: true });
    await expect(amount).toHaveValue('1,000');

    await amount.fill('');
    await amount.pressSequentially('1234567.891');
    await expect(amount).toHaveValue('1,234,567.89');

    await amount.fill('');
    await amount.pressSequentially('1234');
    await amount.press('Home');
    await amount.press('ArrowRight');
    await amount.pressSequentially('9');
    await expect(amount).toHaveValue('19,234');
    expect(await amount.evaluate((input: HTMLInputElement) => input.selectionStart)).toBe(2);

    await amount.press('ArrowRight');
    await amount.press('Backspace');
    await expect(amount).toHaveValue('1,234');
});

test('a huge paste into an amount field keeps sixteen digits and the page responsive', async ({ page }) => {
    const problems = watchPage(page);
    await page.goto('/power');
    const amount = page.getByLabel('Amount', { exact: true });
    await amount.fill('9'.repeat(200_000));
    await expect(amount).toHaveValue('9,999,999,999,999,999', { timeout: 3000 });
    await amount.press('Enter');
    expect(page.url()).toMatch(/\/power$/);
    expect(realProblems(problems)).toEqual([]);
});

test('every link is reachable by keyboard with a visible focus ring, and Enter opens a tool', async ({
    page,
    isMobile,
}) => {
    test.skip(isMobile, 'Keyboard focus is checked on desktop');
    await page.goto('/');
    const links = await page.evaluate(
        () =>
            [...document.querySelectorAll<HTMLElement>('a, button:not([disabled]), summary, [tabindex="0"]')].filter(
                (element) => element.checkVisibility(),
            ).length,
    );
    for (let i = 0; i < links; i += 1) {
        await page.keyboard.press('Tab');
        const outline = await page.evaluate(() => {
            const active = document.activeElement as HTMLElement;
            const style = getComputedStyle(active);
            return { tag: active.tagName, width: style.outlineWidth, style: style.outlineStyle };
        });
        expect(['A', 'BUTTON', 'SUMMARY', 'DIV']).toContain(outline.tag);
        expect({ width: outline.width, style: outline.style }).toEqual({ width: '2px', style: 'solid' });
    }

    await page.locator('.tile__link[href="/power"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS.power.name);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Amount', { exact: true })).toBeFocused();
});

test('old #/ links still open their page, at its own address', async ({ page }) => {
    await page.goto('/?hero=still#/power');
    await expect(page).toHaveURL(/\/power\?hero=still$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS.power.name);
});
