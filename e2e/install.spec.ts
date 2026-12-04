import { expect, type Page, test } from '@playwright/test';
import { FOOTER } from '../src/ui/copy.ts';
import { fakeHeightApi } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

const offerInstall = (page: Page) =>
    page.evaluate(() => {
        const offer = new Event('beforeinstallprompt', { cancelable: true }) as Event & { prompt(): Promise<void> };
        const state = window as unknown as { prompted: number };
        state.prompted = 0;
        offer.prompt = () => {
            state.prompted += 1;
            return Promise.resolve();
        };
        window.dispatchEvent(offer);
        return offer.defaultPrevented;
    });

test.beforeEach(async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
});

test('the install button shows only once the browser offers, and asks it once', async ({ page }) => {
    test.skip(test.info().project.name === 'iphone', 'iPhone gets the Add to Home Screen steps instead');
    await page.goto('/?hero=still');
    const button = page.getByRole('button', { name: FOOTER.install });
    await expect(button).toBeHidden();
    expect(await offerInstall(page)).toBe(true);
    await expect(button).toBeVisible();
    await button.click();
    await expect(button).toBeHidden();
    expect(await page.evaluate(() => (window as unknown as { prompted: number }).prompted)).toBe(1);
});

test('on an iPhone the button opens the two Add to Home Screen steps', async ({ page }) => {
    test.skip(test.info().project.name !== 'iphone', 'Only iPhone and iPad have no install prompt');
    await page.goto('/?hero=still');
    const button = page.getByRole('button', { name: FOOTER.install });
    const steps = page.getByText(FOOTER.installSteps);
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(steps).toBeHidden();
    await button.click();
    await expect(steps).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
});

test('an installed app never offers to install itself', async ({ page }) => {
    await page.addInitScript(() => {
        const real = window.matchMedia.bind(window);
        window.matchMedia = (query: string) =>
            query === '(display-mode: standalone)'
                ? ({ ...real(query), matches: true } as MediaQueryList)
                : real(query);
    });
    await page.goto('/?hero=still');
    await offerInstall(page);
    await expect(page.getByRole('button', { name: FOOTER.install })).toBeHidden();
});
