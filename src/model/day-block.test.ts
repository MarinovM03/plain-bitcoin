import { describe, expect, it } from 'vitest';
import { coinbaseText, dayOf, dayStart, foundThatDay, isBeforeBitcoin } from './day-block.ts';

const GENESIS_COINBASE =
    '04ffff001d0104455468652054696d65732030332f4a616e2f32303039204368616e63656c6c6f72206f6e206272696e6b206f66207365636f6e64206261696c6f757420666f722062616e6b73';
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0).toString(16).padStart(2, '0')).join('');

const push = (text: string) => `${text.length.toString(16).padStart(2, '0')}${ascii(text)}`;

describe('days', () => {
    it('reads a calendar day as midnight UTC and refuses days that do not exist', () => {
        expect(dayStart('2015-05-12')).toBe(1431388800);
        expect(dayStart('2024-02-29')).not.toBeNull();
        expect(dayStart('2023-02-29')).toBeNull();
        expect(dayStart('12/05/2015')).toBeNull();
        expect(dayOf(1431389109)).toBe('2015-05-12');
    });

    it('knows what came before Bitcoin and which blocks fall on a day', () => {
        expect(isBeforeBitcoin('2009-01-02')).toBe(true);
        expect(isBeforeBitcoin('2009-01-03')).toBe(false);
        expect(foundThatDay(1431389109, '2015-05-12')).toBe(true);
        expect(foundThatDay(1231469665, '2009-01-05')).toBe(false);
    });
});

describe('coinbaseText', () => {
    it('reads the headline Satoshi put in the genesis block', () => {
        expect(coinbaseText(GENESIS_COINBASE)).toBe(
            'The Times 03/Jan/2009 Chancellor on brink of second bailout for banks',
        );
    });

    it('keeps a pool tag and drops the numbers and stray bytes around it', () => {
        expect(coinbaseText(`03a2f50d${push('{/Foundry USA Pool #dropgold/A')}08${'00'.repeat(8)}`)).toBe(
            '/Foundry USA Pool #dropgold/',
        );
        expect(coinbaseText(`0320a107${push('8Zc/BTC.COM/')}`)).toBe('/BTC.COM/');
        expect(coinbaseText(`0357ee0e${push('Mined by AntPool')}05${ascii('V,w@g')}`)).toBe('Mined by AntPool');
    });

    it('joins separate messages, caps a long one, and says nothing when there are no words', () => {
        expect(coinbaseText(`${push('Mined by Example')}00${push('hello world')}`)).toBe(
            'Mined by Example · hello world',
        );
        const long = coinbaseText(`4c${(300).toString(16).slice(-2)}${ascii('word '.repeat(60))}`);
        expect(long).toHaveLength(140);
        expect(long?.endsWith('…')).toBe(true);
        expect(coinbaseText('04ffff001d010402')).toBeNull();
        expect(coinbaseText('zz')).toBeNull();
        expect(coinbaseText('abc')).toBeNull();
    });

    it('reads raw bytes when the script does not parse', () => {
        expect(coinbaseText(`4b${ascii('Mined by Example')}`)).toContain('Mined by Example');
    });
});
