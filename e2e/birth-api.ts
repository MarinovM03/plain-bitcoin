import type { Page } from '@playwright/test';
import { subsidy } from '../src/model/supply.ts';
import { fakeHash } from './height-api.ts';

export const GENESIS_TIME = 1231006505;
export const BIRTH_POOL = 'Example Pool';
export const BIRTH_WORDS = 'Mined by Example Pool';
const TXID = 'c'.repeat(64);
const GENESIS_SCRIPT =
    '04ffff001d0104455468652054696d65732030332f4a616e2f32303039204368616e63656c6c6f72206f6e206272696e6b206f66207365636f6e64206261696c6f757420666f722062616e6b73';
const hex = (text: string) => Buffer.from(text).toString('hex');

/** A made-up chain with one block every ten minutes from the genesis time, so any day maps to a known height. */
export function birthHeight(day: string): number {
    const start = Date.parse(`${day}T00:00:00Z`) / 1000;
    return Math.floor((start - 1 - GENESIS_TIME) / 600) + 1;
}

export function birthTime(height: number): number {
    return GENESIS_TIME + height * 600;
}

export async function fakeBirthApi(page: Page): Promise<string[]> {
    const calls: string[] = [];
    const headers = { 'access-control-allow-origin': '*' };
    let asked = 0;
    await page.route(
        /^https:\/\/mempool\.space\/api\/(v1\/mining\/blocks\/timestamp\/\d+|v1\/blocks\/\d+|block\/[0-9a-f]{64}\/txid\/0|tx\/[0-9a-f]{64})$/,
        (route) => {
            const url = route.request().url();
            calls.push(url);
            const path = new URL(url).pathname;
            const number = Number(path.split('/').at(-1));
            if (path.includes('/timestamp/')) {
                return route.fulfill({ json: { height: Math.floor((number - GENESIS_TIME) / 600) }, headers });
            }
            if (path.startsWith('/api/v1/blocks/')) {
                asked = number;
                return route.fulfill({
                    json: [
                        {
                            id: fakeHash(number),
                            height: number,
                            timestamp: birthTime(number),
                            tx_count: 100 + (number % 50),
                            extras: {
                                reward: subsidy(number) + 1000,
                                pool: { id: 1, name: number === 0 ? 'Unknown' : BIRTH_POOL },
                            },
                        },
                    ],
                    headers,
                });
            }
            if (path.endsWith('/txid/0')) return route.fulfill({ body: TXID, headers });
            const scriptsig =
                asked === 0 ? GENESIS_SCRIPT : `03a26e05${(BIRTH_WORDS.length).toString(16)}${hex(BIRTH_WORDS)}`;
            return route.fulfill({ json: { txid: TXID, vin: [{ is_coinbase: true, scriptsig }] }, headers });
        },
    );
    return calls;
}
