import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const PORT = 5176;

/** The pages whose 3D scene is photographed for their card. */
const SCENES = [
    'miner',
    'left',
    'halving',
    'tx',
    'convert',
    'fees',
    'difficulty',
    'block',
    'address',
    'quantum',
    'road',
];

/** A waiting line for the transaction page's picture. An example: the card shows no numbers from it. */
const LINE = [12, 7, 5, 3, 2, 1].map((fee, index) => ({
    blockSize: 1_600_000,
    blockVSize: 998_000,
    nTx: 3200 - index * 250,
    totalFees: fee * 1_200_000,
    medianFee: fee * 1.4,
    feeRange: [fee, fee * 1.1, fee * 1.2, fee * 1.4, fee * 2, fee * 4, fee * 12],
}));
const site = (process.env.VITE_SITE_URL || 'https://plainbitcoin.org').replace(/^https?:\/\//, '').replace(/\/+$/, '');

const { blocks } = JSON.parse(await readFile(new URL('../src/data/blocks-snapshot.json', import.meta.url), 'utf8'));

/** Examples in the same way: what four waits cost, a period a little ahead of its pace, and what the block was paid. */
const FEES = { fastestFee: 12, halfHourFee: 8, hourFee: 5, economyFee: 2, minimumFee: 1 };
const tip = blocks[0].height;
const found = (tip % 2016) + 1;
const PACE_MS = 580_000;
const period = () => ({
    difficultyChange: 3.4,
    estimatedRetargetDate: Date.now() + (2016 - found) * PACE_MS,
    previousTime: Math.round((Date.now() - found * PACE_MS) / 1000),
    previousRetarget: 1,
    nextRetargetHeight: tip - found + 2017,
    timeAvg: PACE_MS,
});
const EXTRAS = {
    reward: 317_500_000,
    totalFees: 5_000_000,
    medianFee: 3,
    feeRange: [1, 2, 2, 3, 5, 9, 60],
    pool: { id: 1, name: 'Example' },
};

/** What the pages would fetch, answered from the saved blocks; anything else fails as if offline. */
function answer(route) {
    const url = route.request().url();
    const headers = { 'access-control-allow-origin': '*' };
    if (url.endsWith('/mempool-blocks')) return route.fulfill({ json: LINE, headers });
    if (url.endsWith('/fees/recommended')) return route.fulfill({ json: FEES, headers });
    if (url.endsWith('/difficulty-adjustment')) return route.fulfill({ json: period(), headers });
    if (url.endsWith(`/v1/blocks/${tip}`))
        return route.fulfill({ json: blocks.map(({ id, height }) => ({ id, height, extras: EXTRAS })), headers });
    if (url.endsWith('/blocks/tip/height')) return route.fulfill({ body: String(tip), headers });
    if (url.endsWith(`/api/blocks/${tip}`)) return route.fulfill({ json: blocks, headers });
    return route.abort();
}

const server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: 'warn' });
await server.listen();
const browser = await chromium.launch();
try {
    const page = await browser.newPage();
    await page.route(/^https:\/\//, (route) => route.abort());
    await page.goto(`http://localhost:${PORT}/?hero=still`);
    await mkdir(new URL('../public/og/', import.meta.url), { recursive: true });
    const ids = await page.evaluate(async () => (await import('/src/tools/index.ts')).TOOL_IDS);
    const shot = await page.evaluate(async () => (await import('/src/postcard/og.ts')).OG_PICTURE);
    const viewport = { width: shot.width, height: shot.height };

    async function photograph(route) {
        const still = route !== 'miner';
        const context = await browser.newContext({
            viewport,
            deviceScaleFactor: 2,
            reducedMotion: still ? 'reduce' : 'no-preference',
        });
        const stage = await context.newPage();
        await stage.route(/^https:\/\//, answer);
        await stage.goto(`http://localhost:${PORT}/${route}?hero=scene`);
        // There is no euro price offline, so the converter's money window stays blank and nothing on it can go stale.
        if (route === 'convert') {
            await stage.locator('input[value="eur"]').check({ force: true });
            await stage.locator('#convert-btc').fill('1');
        }
        if (route === 'miner') await stage.locator('#miner-run').click();
        await stage.addStyleTag({
            content: `body { overflow: hidden; }
                header, footer, .pin, .machine > :not(.machine__stage), .play > :not(.machine__stage) { visibility: hidden !important; }
                .machine__stage { position: fixed !important; inset: 0; margin: 0 !important; width: 100vw; height: 100vh !important; }`,
        });
        await stage.waitForFunction(() => document.documentElement.dataset.scene === 'live', null, { timeout: 60_000 });
        if (route === 'address' || route === 'quantum')
            await stage.locator('[data-sample]').first().dispatchEvent('click');
        await stage.waitForTimeout(4000);
        const image = (await stage.screenshot()).toString('base64');
        await context.close();
        return `data:image/png;base64,${image}`;
    }

    for (const route of ['home', ...ids]) {
        const picture = SCENES.includes(route) ? await photograph(route) : undefined;
        const base64 = await page.evaluate(
            async ({ address, id, picture }) => {
                const { renderOgImage } = await import('/src/postcard/og.ts');
                const bytes = new Uint8Array(await (await renderOgImage(address, id, picture)).arrayBuffer());
                let binary = '';
                for (const byte of bytes) binary += String.fromCharCode(byte);
                return btoa(binary);
            },
            { address: site, id: route, picture },
        );
        const file = route === 'home' ? '../public/og.png' : `../public/og/${route}.png`;
        await writeFile(new URL(file, import.meta.url), Buffer.from(base64, 'base64'));
        console.log(`${file.slice(3)} written for ${site}`);
    }
    await mkdir(new URL('../public/icons/', import.meta.url), { recursive: true });
    // The favicon's orange disc on the plate. Rounded icons for desktops; full-bleed ones for masks and iOS.
    for (const [name, size, rounded] of [
        ['icon-192', 192, true],
        ['icon-512', 512, true],
        ['maskable-512', 512, false],
        ['apple-touch-icon', 180, false],
    ]) {
        const base64 = await page.evaluate(
            async ({ size, rounded }) => {
                const { TOKENS } = await import('/src/styles/tokens.ts');
                const canvas = document.createElement('canvas');
                canvas.width = size;
                canvas.height = size;
                const context = canvas.getContext('2d');
                context.fillStyle = TOKENS.plate;
                context.beginPath();
                context.roundRect(0, 0, size, size, rounded ? size * 0.22 : 0);
                context.fill();
                context.fillStyle = TOKENS.btc;
                context.beginPath();
                context.arc(size / 2, size / 2, size / 4, 0, Math.PI * 2);
                context.fill();
                return canvas.toDataURL('image/png').split(',')[1];
            },
            { size, rounded },
        );
        await writeFile(new URL(`../public/icons/${name}.png`, import.meta.url), Buffer.from(base64, 'base64'));
        console.log(`public/icons/${name}.png written`);
    }
} finally {
    await browser.close();
    await server.close();
}
