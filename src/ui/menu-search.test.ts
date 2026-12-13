import { describe, expect, it } from 'vitest';
import { TOOL_IDS } from '../tools/index.ts';
import { MENU_SEARCH } from './copy-menu.ts';
import { fold, matches } from './menu-search.ts';

describe('menu search', () => {
    it('matches the start of any word, in any case and with or without accents', () => {
        expect(matches('hal', 'Halving clock When the reward halves next')).toBe(true);
        expect(matches('CLOCK', 'Halving clock')).toBe(true);
        expect(matches('cafe', 'Café prices')).toBe(true);
        expect(fold('Éra')).toBe('era');
    });

    it('needs every word of the query, and never matches the middle of a word', () => {
        expect(matches('send fee', 'Cost to send fee payment')).toBe(true);
        expect(matches('send price', 'Cost to send fee payment')).toBe(false);
        expect(matches('ving', 'Halving clock')).toBe(false);
    });

    it('lets an empty or punctuation-only query match everything', () => {
        expect(matches('', 'Be a miner')).toBe(true);
        expect(matches('  ?! ', 'Be a miner')).toBe(true);
    });

    it('gives every machine extra words to be found by', () => {
        for (const id of TOOL_IDS) expect(MENU_SEARCH.words[id].length).toBeGreaterThan(0);
        expect(matches('price', MENU_SEARCH.words.convert)).toBe(true);
        expect(matches('inflation', MENU_SEARCH.words.power)).toBe(true);
    });
});
