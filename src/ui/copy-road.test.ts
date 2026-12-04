import { describe, expect, it } from 'vitest';
import { periodOf } from '../model/road.ts';
import { TOOL_IDS } from '../tools/index.ts';
import { ageWords, dayAndMonth, formatWhen, ROAD_ERAS, ROAD_TEXT, spanText } from './copy-road.ts';

const entries = ROAD_ERAS.flatMap((era) => era.entries);

describe('the Road to Bitcoin timeline', () => {
    it('runs in order of when each entry starts, era after era', () => {
        const starts = entries.map((entry) => periodOf(entry.when).start);
        expect(starts).toEqual([...starts].sort());
    });

    it('dates every entry as a year, a month or a real day', () => {
        for (const { when } of entries) {
            expect(when).toMatch(/^\d{4}(-\d{2}(-\d{2})?)?$/);
            const { start, end } = periodOf(when);
            expect(Number.isNaN(Date.parse(start)) || Number.isNaN(Date.parse(end))).toBe(false);
            expect(new Date(`${start}T00:00:00Z`).toISOString().slice(0, 10)).toBe(start);
        }
    });

    it('links every entry to its own https source, and every tool link to a real tool', () => {
        const sources = entries.map((entry) => entry.source);
        for (const source of sources) expect(new URL(source).protocol).toBe('https:');
        expect(new Set(sources).size).toBe(sources.length);
        for (const { tool } of entries) if (tool) expect(TOOL_IDS).toContain(tool);
    });

    it('gives every entry its own link-safe id and a short story', () => {
        const ids = entries.map((entry) => entry.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const { id, story } of entries) {
            expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
            expect(story.length).toBeGreaterThan(20);
            expect(story.length).toBeLessThanOrEqual(200);
        }
    });

    it('draws the big moments larger: the keys, the proof of work, the paper, the first block and the upgrades', () => {
        expect(entries.filter((entry) => entry.big).map((entry) => entry.id)).toEqual([
            'public-keys',
            'hashcash',
            'b-money',
            'bitcoin-paper',
            'block-0',
            'first-halving',
            'segwit',
            'taproot',
        ]);
    });

    it('has no repeated titles or short names', () => {
        const titles = entries.map((entry) => entry.title);
        const shorts = entries.map((entry) => entry.short);
        expect(new Set(titles).size).toBe(titles.length);
        expect(new Set(shorts).size).toBe(shorts.length);
    });

    it('marks the five works the Bitcoin paper cites', () => {
        expect(entries.filter((entry) => entry.cited).map((entry) => entry.short)).toEqual([
            "Merkle's hash trees",
            "Haber and Stornetta's time-stamp chain",
            'one hash for many time-stamps',
            'Hashcash',
            'b-money',
        ]);
    });

    it('uses plain punctuation: no em dashes', () => {
        const words = JSON.stringify(entries) + JSON.stringify(ROAD_TEXT);
        expect(words).not.toContain('—');
    });
});

describe('formatWhen and the answer words', () => {
    it('writes a date as precisely as its source', () => {
        expect(formatWhen('1977')).toBe('1977');
        expect(formatWhen('1976-11')).toBe('Nov 1976');
        expect(formatWhen('1997-03-28')).toBe('28 Mar 1997');
        expect(dayAndMonth('1990-05-04')).toBe('4 May');
    });

    it('counts years, then days in the first year', () => {
        expect(ageWords({ side: 'before', years: 18, days: 6809 })).toEqual({ count: 18, word: 'years' });
        expect(ageWords({ side: 'after', years: 1, days: 400 })).toEqual({ count: 1, word: 'year' });
        expect(ageWords({ side: 'after', years: 0, days: 1 })).toEqual({ count: 1, word: 'day' });
    });

    it('names a gap in its own unit', () => {
        expect(spanText({ unit: 'year', count: 1 })).toBe('1 year');
        expect(spanText({ unit: 'month', count: 11 })).toBe('11 months');
        expect(spanText({ unit: 'day', count: 9 })).toBe('9 days');
    });
});
