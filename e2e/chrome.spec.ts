import { expect, test } from '@playwright/test';
import { TOOL_GROUPS, TOOL_IDS } from '../src/tools/index.ts';
import { FOOTER, NAV, pageTitle, SITE_NAME, TOOLS } from '../src/ui/copy.ts';
import { MENU_SEARCH } from '../src/ui/copy-menu.ts';
import { fakeHeightApi } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

const BARE_LABELS = ['Left', 'Power', 'Convert', 'DCA', 'Address'];

test.beforeEach(async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
});

test('home tiles, page titles and headings use the plain names, never a bare short label', async ({ page }) => {
    await page.goto('/?hero=still');
    for (const id of TOOL_IDS) {
        const tile = page.locator(`.tile__link[href="/${id}"]`);
        await expect(tile.locator('.tile__name')).toHaveText(TOOLS[id].name);
        await expect(tile.locator('.tile__line')).toHaveText(TOOLS[id].description);
    }
    const linkText = await page.locator('a').evaluateAll((links) => links.map((link) => link.textContent?.trim()));
    for (const label of BARE_LABELS) expect(linkText).not.toContain(label);
    for (const id of TOOL_IDS) {
        await page.goto(`/${id}?hero=still`);
        await expect(page).toHaveTitle(pageTitle(TOOLS[id].name));
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS[id].name);
    }
});

test('the Machines menu opens every machine from any page, marks the current one and closes on arrival', async ({
    page,
}) => {
    // It opens every machine in turn, so its time grows with the list.
    test.setTimeout(60_000);
    await page.goto('/?hero=still');
    await expect(page.getByRole('link', { name: SITE_NAME })).toHaveAttribute('aria-current', 'page');
    const button = page.getByRole('button', { name: NAV.menu });
    const menu = page.getByRole('navigation', { name: NAV.menuLabel });
    await expect(menu).toBeHidden();
    for (const group of TOOL_GROUPS) {
        await expect(page.locator(`#gallery-${group.id}`)).toHaveText(NAV.groups[group.id]);
    }
    for (const id of TOOL_IDS) {
        await button.click();
        await expect(menu).toBeVisible();
        await expect(menu.locator('.menu__name')).toHaveText(
            TOOL_GROUPS.flatMap((group) => group.tools).map((tool) => TOOLS[tool].name),
        );
        await menu.locator(`a[href="/${id}"]`).click();
        await expect(page).toHaveURL(new RegExp(`/${id}$`));
        await expect(menu).toBeHidden();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(TOOLS[id].name);
        await expect(page.locator(`#machines a[href="/${id}"]`)).toHaveAttribute('aria-current', 'page');
    }
    await button.click();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
});

test('the menu search narrows the machines as you type, and Enter opens the first one left', async ({ page }) => {
    await page.goto('/?hero=still');
    await page.getByRole('button', { name: NAV.menu }).click();
    const menu = page.getByRole('navigation', { name: NAV.menuLabel });
    const search = menu.getByRole('searchbox', { name: NAV.search });
    const names = menu.locator('.menu__name:visible');
    await search.fill('hal');
    await expect(names).toHaveText([TOOLS.halving.name]);
    await expect(page.locator('#menu-yours')).toBeHidden();
    await search.fill('price');
    await expect(names).toHaveText([TOOLS.convert.name]);
    await search.fill('zzz');
    await expect(names).toHaveCount(0);
    await expect(menu.getByRole('status')).toHaveText(MENU_SEARCH.none('zzz'));
    await search.fill('inflation');
    await search.press('Enter');
    await expect(page).toHaveURL(/\/power$/);
    await expect(menu).toBeHidden();
    await page.getByRole('button', { name: NAV.menu }).click();
    await expect(search).toHaveValue('');
    await expect(menu.locator('.menu__name')).toHaveCount(TOOL_IDS.length);
    await search.fill('send');
    await search.press('ArrowDown');
    await expect(menu.locator(`a[href="/fees"]`)).toBeFocused();
});

test('opening the menu with a mouse puts the cursor in the search, and the arrows walk the machines', async ({
    page,
    isMobile,
}) => {
    test.skip(isMobile, 'A touch screen keeps the keyboard down until the search is tapped');
    await page.goto('/?hero=still');
    await page.getByRole('button', { name: NAV.menu }).click();
    const menu = page.getByRole('navigation', { name: NAV.menuLabel });
    const search = menu.getByRole('searchbox', { name: NAV.search });
    await expect(search).toBeFocused();
    await page.keyboard.type('stack');
    const shown = menu.locator('.menu__link:visible');
    await expect(shown).toHaveCount(2);
    await page.keyboard.press('ArrowDown');
    await expect(shown.nth(0)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(shown.nth(1)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(shown.nth(1)).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(search).toBeFocused();
    await search.fill('');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    await expect(menu.locator('.menu__link').last()).toBeFocused();
    await page.keyboard.press('Home');
    await expect(menu.locator('.menu__link').first()).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(menu).toBeHidden();
});

test('on a touch screen opening the menu leaves the keyboard down', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Touch only');
    await page.goto('/?hero=still');
    // A tap, not a click: Chromium's emulated phone turns into a mouse device the moment one is clicked.
    await page.getByRole('button', { name: NAV.menu }).tap();
    await expect(page.getByRole('navigation', { name: NAV.menuLabel })).toBeVisible();
    await expect(page.locator('#menu-search')).not.toBeFocused();
});

test('the footer offers a follow link, every tool by name and the privacy line', async ({ page }) => {
    await page.goto('/?hero=still');
    const footer = page.getByRole('contentinfo');
    const follow = footer.getByRole('link', { name: FOOTER.follow });
    await expect(follow).toHaveAttribute('href', FOOTER.followUrl);
    await expect(follow).toHaveAttribute('rel', 'noopener noreferrer');
    expect((await follow.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await expect(footer.locator('.footer__link')).toHaveText(TOOL_IDS.map((id) => TOOLS[id].name));
    await expect(footer.getByText(FOOTER.privacy)).toBeVisible();
});

test('every link that leaves the site opens in a new tab, so the page and its answer stay open', async ({ page }) => {
    for (const path of ['/', ...TOOL_IDS.map((id) => `/${id}`)]) {
        await page.goto(`${path}?hero=still`);
        await expect(page.locator('#status')).toHaveAttribute('data-state', 'live');
        const offsite = await page
            .locator('a[href^="http"]')
            .evaluateAll((links) =>
                links
                    .filter((link) => new URL((link as HTMLAnchorElement).href).origin !== window.location.origin)
                    .map(
                        (link) =>
                            `${link.getAttribute('target')} ${link.getAttribute('rel')} ${link.getAttribute('href')}`,
                    ),
            );
        expect(offsite.length).toBeGreaterThan(0);
        for (const entry of offsite) expect(entry).toMatch(/^_blank noopener noreferrer /);
    }
});

test('only the bar, the canvas and a machine scene are pinned, so a short screen never traps the page', async ({
    page,
}) => {
    await page.goto('/convert');
    await expect(page.locator('#tool-result')).not.toHaveText('');
    const pinned = await page.evaluate(() =>
        [...document.querySelectorAll('body *')]
            .filter((element) => ['sticky', 'fixed'].includes(getComputedStyle(element).position))
            .map((element) => element.className.toString())
            .filter((name) => !/^(topbar|stage-canvas|machine__stage|menu$)/.test(name)),
    );
    expect(pinned).toEqual([]);
});
