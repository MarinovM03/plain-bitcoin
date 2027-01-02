import { expect, type Page, test } from '@playwright/test';
import { ROAD, TOOLS } from '../src/ui/copy.ts';
import { ROAD_STEPS, ROAD_TEXT } from '../src/ui/copy-road.ts';
import { formatWhole } from '../src/util/format.ts';
import { realProblems } from './console.ts';
import { BLOCK_POOL, BLOCK_WORDS, dayHeight, dayTime, fakeDayBlockApi } from './day-block-api.ts';
import { FAKE_HEIGHT, fakeHeightApi, isStatusFeed } from './height-api.ts';
import { fakePriceApi } from './price-api.ts';

const ENTRIES = ROAD_STEPS;
const entry = (short: string) => {
    const found = ENTRIES.find((item) => item.short === short);
    if (!found) throw new Error(short);
    return found;
};
const stepOf = (id: string) => ENTRIES.findIndex((item) => item.id === id);
const clock = (seconds: number) => new Date(seconds * 1000).toISOString().slice(11, 16);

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
});

async function open(page: Page) {
    await page.goto('/road');
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'road');
    await expect(page.locator('#tool-result')).toHaveText(ROAD.empty);
}

async function type(page: Page, day: string, month: string, year: string) {
    await page.locator('#road-day').fill(day);
    await page.locator('#road-month').fill(month);
    await page.locator('#road-year').fill(year);
}

test('a typed date is placed on the road in the browser, with nothing sent', async ({ page }) => {
    const { external, problems } = watch(page);
    await open(page);
    await expect(page.getByRole('group', { name: ROAD.legend, exact: true })).toBeVisible();
    await expect(page.locator('#road-day')).toHaveAttribute('autocomplete', 'off');
    await page.locator('#road-day').click();
    await page.keyboard.type('14051990');
    await expect(page.locator('#road-day')).toHaveValue('14');
    await expect(page.locator('#road-month')).toHaveValue('05');
    await expect(page.locator('#road-year')).toHaveValue('1990');

    await expect(page.locator('#tool-result-figure')).toHaveText(`18 years ${ROAD_TEXT.side.before}`);
    await expect(page.locator('#tool-result')).toHaveText(
        ROAD_TEXT.answer.before(
            '14 May 1990',
            '18 years',
            ROAD_TEXT.place.between(entry('DigiCash'), entry("Haber and Stornetta's time-stamp chain")),
        ),
    );
    await expect(page.locator('#road-around-title')).toHaveText(ROAD.around);
    const cards = page.locator('#road-around .road-card');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText(ROAD_TEXT.around.before);
    await expect(cards.nth(0)).toContainText(ROAD_TEXT.gap.before('1 year'));
    await expect(cards.nth(0)).toContainText(entry('DigiCash').story);
    await expect(cards.nth(1)).toContainText(ROAD_TEXT.around.after);
    await expect(cards.nth(1)).toContainText(ROAD_TEXT.gap.after('1 year'));
    await expect(page.locator('#road-around')).not.toContainText('you were born');
    await expect(page.locator('#road-also')).toBeHidden();

    await expect(page.locator('#road-story')).toHaveAttribute('data-step', 'digicash');
    await expect(page.locator('#road-card')).toContainText(ROAD_TEXT.gap.before('1 year'));
    await expect(page.locator('#picture-caption')).toHaveText(ROAD_TEXT.caption);
    await expect(page.locator('#picture-plot')).toContainText(ROAD_TEXT.picture.date('1990'));
    await expect(page.locator('.picture')).toHaveAttribute(
        'data-summary',
        new RegExp(`you=0\\.\\d{3};sel=${stepOf('digicash')}$`),
    );
    expect(new URL(page.url()).hash).toBe('');
    await expect(page.locator('#road-block')).toBeHidden();
    await expect(page.locator('[data-share="print"]')).toBeEnabled();
    await expect(page.locator('.privacy-line')).toHaveText(TOOLS.road.privacy);
    expect(external).toEqual([]);
    expect(realProblems(problems)).toEqual([]);
});

test('a pasted date fills all three boxes, day first or ISO', async ({ page }) => {
    await open(page);
    for (const text of ['14/05/1990', '1990-05-14']) {
        await page.locator('#road-day').fill('');
        await page.locator('#road-day').focus();
        await page.evaluate((value) => {
            const data = new DataTransfer();
            data.setData('text/plain', value);
            document
                .querySelector('#road-day')
                ?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
        }, text);
        await expect(page.locator('#road-day')).toHaveValue('14');
        await expect(page.locator('#road-month')).toHaveValue('05');
        await expect(page.locator('#road-year')).toHaveValue('1990');
        await expect(page.locator('#tool-result-figure')).toContainText('18');
    }
});

test('a day that does not exist or has not come yet is said plainly, and nothing can be shared', async ({ page }) => {
    await open(page);
    await page.locator('#road-month').fill('13');
    await expect(page.locator('#road-month')).toHaveValue('1');
    await expect(page.locator('#road-problem')).toHaveText(ROAD_TEXT.refused.month);
    await page.locator('#road-day').fill('45');
    await expect(page.locator('#road-day')).toHaveValue('4');
    await expect(page.locator('#road-problem')).toHaveText(ROAD_TEXT.refused.day);
    await type(page, '31', '04', '2000');
    await expect(page.locator('#road-problem')).toHaveText(ROAD_TEXT.invalid);
    await expect(page.locator('#tool-result')).toHaveText(ROAD.empty);
    await expect(page.locator('[data-share="print"]')).toBeDisabled();

    await type(page, '01', '01', '2999');
    await expect(page.locator('#road-problem')).toHaveText(ROAD_TEXT.future);
    await type(page, '01', '01', '1850');
    await expect(page.locator('#road-problem')).toHaveText(ROAD_TEXT.tooEarly);
    await type(page, '29', '02', '2000');
    await expect(page.locator('#road-problem')).toBeHidden();
    await expect(page.locator('#tool-result')).toContainText('was 8 years before');
});

test('from the first block on, Find the block asks mempool.space for that day only', async ({ page }) => {
    const calls = await fakeDayBlockApi(page);
    const { external, problems } = watch(page);
    await open(page);
    await type(page, '12', '05', '2015');
    await expect(page.locator('#tool-result-figure')).toHaveText(`6 years ${ROAD_TEXT.side.after}`);
    await expect(page.locator('#road-block')).toBeVisible();
    expect(external).toEqual([]);

    await page.locator('#road-find').click();
    const height = dayHeight('2015-05-12');
    await expect(page.locator('#road-found-title')).toHaveText(`Block ${formatWhole(height)}`);
    await expect(page.locator('#road-found-line')).toHaveText(
        ROAD_TEXT.block.sameDay('12 May 2015', clock(dayTime(height)), BLOCK_POOL),
    );
    await expect(page.locator('#road-words-text')).toHaveText(BLOCK_WORDS);
    await expect(page.locator('#road-explorer')).toHaveAttribute(
        'href',
        /^https:\/\/mempool\.space\/block\/[0-9a-f]{64}$/,
    );
    expect(calls).toHaveLength(4);
    expect(calls[0]).toBe(
        `https://mempool.space/api/v1/mining/blocks/timestamp/${Date.parse('2015-05-12T00:00:00Z') / 1000 - 1}`,
    );
    expect(external).toEqual(calls);

    await page.locator('#road-year').fill('2016');
    await expect(page.locator('#road-found')).toBeHidden();
    expect(realProblems(problems)).toEqual([]);
});

test('the first block sample shows its headline and words', async ({ page }) => {
    await fakeDayBlockApi(page);
    await open(page);
    await page.getByRole('button', { name: 'The first block' }).click();
    await expect(page.locator('#tool-result')).toHaveText(ROAD_TEXT.answer.same);
    await expect(page.locator('#road-around .road-card').filter({ hasText: ROAD_TEXT.around.day })).toContainText(
        entry('the first block').title,
    );
    await page.locator('#road-find').click();
    await expect(page.locator('#road-found-line')).toHaveText(ROAD_TEXT.block.genesisDay('18:15'));
    await expect(page.locator('#road-words-text')).toContainText('Chancellor on brink of second bailout for banks');
});

test('a failed lookup says so', async ({ page }) => {
    await open(page);
    await page.route(/^https:\/\/mempool\.space\/api\/v1\/mining\//, (route) => route.abort());
    await type(page, '12', '05', '2015');
    await page.locator('#road-find').click();
    await expect(page.locator('#road-status')).toHaveText(ROAD_TEXT.block.failed);
});

test('the road starts on the first block and walks one step at a time, by arrow, key, era and tap', async ({
    page,
}) => {
    const { problems } = watch(page);
    await open(page);
    const story = page.locator('#road-story');
    await expect(story).toHaveAttribute('data-step', 'block-0');
    await expect(page.locator('#road-count')).toHaveText(ROAD_TEXT.story.count(stepOf('block-0') + 1, ENTRIES.length));
    await expect(page.locator('#road-card .road-card__gap')).toHaveCount(0);

    await page.getByRole('button', { name: ROAD_TEXT.story.next }).click();
    await expect(story).toHaveAttribute('data-step', 'v0-1');
    expect(new URL(page.url()).hash).toBe('#v0-1');
    await page.keyboard.press('ArrowLeft');
    await expect(story).toHaveAttribute('data-step', 'block-0');

    await page.locator('[data-era="ideas"]').click();
    await expect(story).toHaveAttribute('data-step', ENTRIES[0]?.id ?? '');
    await expect(page.locator('[data-era="ideas"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: ROAD_TEXT.story.previous })).toBeDisabled();
    await page.locator('[data-era="attempts"]').click();
    await expect(story).toHaveAttribute('data-step', 'one-hash-many-stamps');

    const plot = page.locator('#picture-plot');
    const box = await plot.boundingBox();
    await plot.click({ position: { x: (box?.width ?? 0) - 1, y: (box?.height ?? 0) / 2 } });
    await expect(story).toHaveAttribute('data-step', ENTRIES.at(-1)?.id ?? '');
    await expect(page.getByRole('button', { name: ROAD_TEXT.story.next })).toBeDisabled();
    await expect(page.locator('.picture')).toHaveAttribute('data-summary', new RegExp(`sel=${ENTRIES.length - 1}$`));
    expect(realProblems(problems)).toEqual([]);
});

test('a link to one step opens it, and a typed date never goes in the address', async ({ page }) => {
    await page.goto('/road#segwit');
    await expect(page.locator('main')).toHaveAttribute('data-ready', 'road');
    await expect(page.locator('#road-story')).toHaveAttribute('data-step', 'segwit');
    await expect(page.locator('#road-card')).toContainText(entry('SegWit').story);
    await type(page, '14', '05', '1990');
    await expect(page.locator('#road-story')).toHaveAttribute('data-step', 'digicash');
    expect(new URL(page.url()).hash).toBe('');
});

test('a date on a step, and one shared with a step in another year, are both said', async ({ page }) => {
    await open(page);
    await type(page, '28', '03', '1997');
    const cards = page.locator('#road-around .road-card');
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(1)).toContainText(ROAD_TEXT.around.day);
    await expect(cards.nth(1).locator('.road-card__gap')).toHaveCount(0);
    await expect(page.locator('#road-card')).toContainText(ROAD_TEXT.gap.day);
    await expect(cards.nth(1)).toContainText(entry('Hashcash').title);
    await expect(page.locator('#road-story')).toHaveAttribute('data-step', 'hashcash');

    await type(page, '03', '01', '1985');
    await expect(page.locator('#road-also')).toHaveText(ROAD_TEXT.answer.also('3 January', entry('the first block')));
    await expect(page.locator('#road-card')).toBeVisible();
});

test('every step sits folded in one list; a line opens its story with the source in a new tab', async ({ page }) => {
    // It walks all of the steps one by one: about 30 s in WebKit alone, and several times that beside other tests.
    test.setTimeout(180_000);
    await open(page);
    const rows = page.locator('.road-row[data-step]');
    await expect(rows.first()).toBeHidden();
    await page.locator('.road-all__summary').click();
    await expect(rows).toHaveCount(ENTRIES.length);
    await rows.nth(stepOf('pizza')).click();
    await expect(page.locator('#road-story')).toHaveAttribute('data-step', 'pizza');
    await expect(rows.nth(stepOf('pizza'))).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('#road-next')).toBeVisible();
    await expect(page.locator('#road-next-title')).toContainText('3.125 to 1.5625 BTC a block');

    await page.locator('[data-era="ideas"]').click();
    for (const [index, item] of ENTRIES.entries()) {
        await expect(page.locator('#road-story')).toHaveAttribute('data-step', item.id);
        const source = page.locator('#road-card .road-card__source');
        await expect(source).toHaveAttribute('href', item.source);
        await expect(source).toHaveAttribute('target', '_blank');
        await expect(source).toHaveAttribute('rel', 'noopener noreferrer');
        if (item.tool)
            await expect(page.locator('#road-card .road-card__tool')).toHaveAttribute('href', `/${item.tool}`);
        if (index < ENTRIES.length - 1) await page.getByRole('button', { name: ROAD_TEXT.story.next }).click();
    }
});

test('home: the tile draws the road from the timeline alone and asks for no day', async ({ page }) => {
    const calls = await fakeDayBlockApi(page);
    await page.goto('/?hero=still');
    await expect(page.locator('[data-chart="road"] .gauge-road')).toBeVisible();
    await expect(page.locator('[data-fact="road"]')).toHaveText('1976');
    const newest = `https://mempool.space/api/v1/blocks/${FAKE_HEIGHT}`;
    await expect.poll(() => calls).toEqual([newest]);
});
