import { expect, type Page, test } from '@playwright/test';
import { FLAGS, TOOLS } from '../src/ui/copy.ts';
import { FLAGS_TEXT } from '../src/ui/copy-flags.ts';
import { POSTCARD } from '../src/ui/copy-postcard.ts';
import { realProblems } from './console.ts';
import { fakeHeightApi, isStatusFeed } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

const SEED = 'abandon ability able about above absent absorb abstract absurd abuse access accident';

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

test.beforeEach(async ({ page }) => {
    await fakeHeightApi(page);
    await fakePriceApi(page);
    await page.goto('/flags');
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'flags');
    await expect(page.locator('#tool-result')).toHaveText(FLAGS.empty);
});

test('marks a fake support message, quotes what tripped each flag, and sends nothing', async ({ page }) => {
    const { external, problems } = watch(page);
    await page.getByLabel(FLAGS.field).fill(FLAGS_TEXT.samples[0]);
    await expect(page.locator('#tool-result-figure')).toHaveText(`4 ${FLAGS_TEXT.unit(4)}`);
    await expect(page.locator('#tool-result')).toHaveText(FLAGS_TEXT.verdict.high);
    await expect(page.locator('#tool-result-detail')).toHaveText(FLAGS_TEXT.detail(1, 3, 1));
    const titles = page.locator('.flag__title');
    await expect(titles.first()).toHaveText(FLAGS_TEXT.flags['asks-seed'].title);
    await expect(page.locator('.flag--high .flag__quote')).toHaveText(['24-word', 'recovery phrase']);
    await expect(page.locator('#flags-text .flag-mark--high')).toHaveText(['24-word', 'recovery phrase']);
    await expect(page.locator('#flags-text')).toHaveText(FLAGS_TEXT.samples[0]);
    await expect(page.locator('[data-share="print"]')).toBeEnabled();
    await expect(page.locator('.privacy-line')).toHaveText(TOOLS.flags.privacy);
    expect(external).toEqual([]);
    expect(realProblems(problems)).toEqual([]);
});

test('the samples each trip their own signs, and an ordinary message trips none', async ({ page }) => {
    await page.getByRole('button', { name: FLAGS.samples[1] }).click();
    await expect(page.locator('.flag__title').first()).toHaveText(FLAGS_TEXT.flags.giveaway.title);
    await page.getByRole('button', { name: FLAGS.samples[2] }).click();
    await expect(page.locator('.flag__title')).toContainText([FLAGS_TEXT.flags['pay-to-unlock'].title]);

    await page.getByLabel(FLAGS.field).fill('Hey, I sent you the 0.002 BTC for dinner. Thanks!');
    await expect(page.locator('#tool-result-figure')).toHaveText(`0 ${FLAGS_TEXT.unit(0)}`);
    await expect(page.locator('#tool-result')).toHaveText(FLAGS_TEXT.verdict.none);
    await expect(page.locator('#flags-found')).toBeHidden();

    await page.getByLabel(FLAGS.field).fill('');
    await expect(page.locator('#tool-result')).toHaveText(FLAGS.empty);
    await expect(page.locator('[data-share="print"]')).toBeDisabled();
});

test('seed words or a private key pasted in are cleared at once and never kept', async ({ page }) => {
    const field = page.getByLabel(FLAGS.field);
    await field.fill(`Here are my words: ${SEED}`);
    await expect(field).toHaveValue('');
    await expect(page.locator('#flags-guard')).toHaveText(FLAGS_TEXT.secret);
    await expect(page.locator('#tool-result')).toHaveText(FLAGS.empty);

    await field.fill('Import this key: 5HueCGU8rMjxEXxiPuD5BDku4MkFqeZyd4dZ1jvhTVqvbTLvyTJ');
    await expect(field).toHaveValue('');
    await expect(page.locator('#flags-guard')).toHaveText(FLAGS_TEXT.secret);
});

test('the postcard carries the signs found, never the message', async ({ page }) => {
    await page.getByLabel(FLAGS.field).fill(FLAGS_TEXT.samples[0]);
    const post = new URL((await page.locator('[data-share-post]').getAttribute('href')) ?? '');
    const text = post.searchParams.get('text') ?? '';
    expect(text).toContain(POSTCARD.flags.line(FLAGS_TEXT.flags['asks-seed'].title.toLowerCase()));
    expect(text).not.toContain('secure-wallet-verify');
    expect(text).not.toContain('Wallet support team');
});

test('leaving the page clears the box', async ({ page }) => {
    await page.getByLabel(FLAGS.field).fill(FLAGS_TEXT.samples[0]);
    await page.goto('/');
    await page.goBack();
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'flags');
    await expect(page.getByLabel(FLAGS.field)).toHaveValue('');
});

test('home: the tile draws the made-up support message, its flagged words in colour', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-chart="flags"] .gauge-flags')).toBeVisible();
    await expect(page.locator('[data-chart="flags"] .g-fill--btc')).not.toHaveCount(0);
    await expect(page.locator('[data-fact="flags"]')).toHaveText('16');
});
