import { describe, expect, it } from 'vitest';
import { VISIT_GAP_MS } from './holding.ts';
import { parseVisits, recordVisit, sinceVisit } from './visit.ts';

const HOUR = 60 * 60 * 1000;
const FIRST = { at: 1_800_000_000_000, height: 978_000, usd: 60_000 };

describe('recordVisit', () => {
    it('starts with one mark and nothing to compare', () => {
        expect(recordVisit(null, FIRST)).toEqual({ visit: FIRST, previous: null });
    });

    it('keeps the visit as it is for readings within the hour', () => {
        const visits = recordVisit(null, FIRST);
        const soon = { ...FIRST, at: FIRST.at + VISIT_GAP_MS - 1, height: 978_005 };
        expect(recordVisit(visits, soon)).toBe(visits);
    });

    it('turns the old visit into the one to compare with after the gap', () => {
        const later = { at: FIRST.at + 3 * HOUR, height: 978_018, usd: 61_260 };
        expect(recordVisit(recordVisit(null, FIRST), later)).toEqual({ visit: later, previous: FIRST });
    });
});

describe('sinceVisit', () => {
    it('counts blocks, the price change and the time since the last visit', () => {
        const later = { at: FIRST.at + 3 * HOUR, height: 978_018, usd: 61_260 };
        const visits = recordVisit(recordVisit(null, FIRST), later);
        const now = { ...later, at: later.at + 10 * 60 * 1000, height: 978_019 };
        const since = sinceVisit(visits, now);
        expect(since?.blocks).toBe(19);
        expect(since?.priceChange).toBeCloseTo(0.021, 10);
        expect(since?.elapsedMs).toBe(3 * HOUR + 10 * 60 * 1000);
    });

    it('says nothing on a first visit, and never counts blocks backwards', () => {
        expect(sinceVisit(null, FIRST)).toBeNull();
        expect(sinceVisit({ visit: FIRST, previous: null }, FIRST)).toBeNull();
        const behind = sinceVisit({ visit: FIRST, previous: { ...FIRST, at: 1, height: 978_100 } }, FIRST);
        expect(behind?.blocks).toBe(0);
    });
});

describe('parseVisits', () => {
    it('reads back what recordVisit wrote', () => {
        const visits = recordVisit(recordVisit(null, FIRST), { ...FIRST, at: FIRST.at + 2 * HOUR });
        expect(parseVisits(JSON.parse(JSON.stringify(visits)))).toEqual(visits);
    });

    it('reads anything malformed or tampered with as nothing kept', () => {
        expect(parseVisits(null)).toBeNull();
        expect(parseVisits({ visit: { ...FIRST, usd: -1 }, previous: null })).toBeNull();
        expect(parseVisits({ visit: { ...FIRST, height: 1.5 }, previous: null })).toBeNull();
        expect(parseVisits({ visit: FIRST, previous: { ...FIRST, at: FIRST.at + 1 } })).toEqual({
            visit: FIRST,
            previous: null,
        });
        expect(parseVisits({ off: true })).toBeNull();
    });
});
