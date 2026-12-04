import { describe, expect, it } from 'vitest';
import {
    distanceFrom,
    fractionOn,
    gapFrom,
    nearestStep,
    parseDay,
    periodOf,
    placeOn,
    precisionOf,
    sameDayOfYear,
    spanBetween,
    splitPasted,
    typedPart,
} from './road.ts';

describe('parseDay', () => {
    it('reads a real date with or without leading zeros', () => {
        expect(parseDay({ day: '14', month: '5', year: '1990' })).toBe('1990-05-14');
        expect(parseDay({ day: '03', month: '01', year: '2009' })).toBe('2009-01-03');
        expect(parseDay({ day: ' 7 ', month: '09', year: '1985 ' })).toBe('1985-09-07');
    });

    it('takes 29 February only in a leap year', () => {
        expect(parseDay({ day: '29', month: '2', year: '2000' })).toBe('2000-02-29');
        expect(parseDay({ day: '29', month: '2', year: '1996' })).toBe('1996-02-29');
        expect(parseDay({ day: '29', month: '2', year: '1900' })).toBeNull();
        expect(parseDay({ day: '29', month: '2', year: '2023' })).toBeNull();
    });

    it('turns away days that do not exist and anything that is not a number', () => {
        expect(parseDay({ day: '31', month: '4', year: '1990' })).toBeNull();
        expect(parseDay({ day: '0', month: '4', year: '1990' })).toBeNull();
        expect(parseDay({ day: '12', month: '13', year: '1990' })).toBeNull();
        expect(parseDay({ day: '12', month: '0', year: '1990' })).toBeNull();
        expect(parseDay({ day: '12', month: '4', year: '90' })).toBeNull();
        expect(parseDay({ day: '1e1', month: '4', year: '1990' })).toBeNull();
        expect(parseDay({ day: '', month: '', year: '' })).toBeNull();
        expect(parseDay({ day: '12', month: '4', year: '0999' })).toBeNull();
    });
});

describe('splitPasted', () => {
    it('splits a day-first date and an ISO date', () => {
        expect(splitPasted('14/05/1990')).toEqual({ day: '14', month: '05', year: '1990' });
        expect(splitPasted('14.5.1990')).toEqual({ day: '14', month: '5', year: '1990' });
        expect(splitPasted(' 1990-05-14 ')).toEqual({ day: '14', month: '05', year: '1990' });
    });

    it('leaves a two-digit year and plain text alone', () => {
        expect(splitPasted('14/05/90')).toBeNull();
        expect(splitPasted('May 14, 1990')).toBeNull();
        expect(splitPasted('14')).toBeNull();
    });
});

describe('periodOf and precisionOf', () => {
    it('covers a whole year, a whole month or one day', () => {
        expect(periodOf('1991')).toEqual({ start: '1991-01-01', end: '1991-12-31' });
        expect(periodOf('2000-02')).toEqual({ start: '2000-02-01', end: '2000-02-29' });
        expect(periodOf('2009-01-03')).toEqual({ start: '2009-01-03', end: '2009-01-03' });
        expect([precisionOf('1991'), precisionOf('1991-06'), precisionOf('1991-06-05')]).toEqual([
            'year',
            'month',
            'day',
        ]);
    });
});

describe('placeOn', () => {
    const whens = ['1989', '1991', '1991-06', '2009-01-03', '2009-01-12'];

    it('finds the entries either side of a day', () => {
        expect(placeOn('1990-05-14', whens)).toEqual({ before: 0, during: [], after: 1 });
        expect(placeOn('2009-01-05', whens)).toEqual({ before: 3, during: [], after: 4 });
    });

    it('lists the entries whose year, month or day holds the day', () => {
        expect(placeOn('1991-06-20', whens)).toEqual({ before: 0, during: [1, 2], after: 3 });
        expect(placeOn('1991-02-01', whens)).toEqual({ before: 0, during: [1], after: 2 });
        expect(placeOn('2009-01-03', whens)).toEqual({ before: 1, during: [3], after: 4 });
    });

    it('takes the entry that ended last, even when an earlier one started first', () => {
        expect(placeOn('1983-02-01', ['1982', '1982-07'])).toEqual({ before: 0, during: [], after: null });
    });

    it('has nothing before the first entry or after the last', () => {
        expect(placeOn('1970-01-01', whens)).toEqual({ before: null, during: [], after: 0 });
        expect(placeOn('2026-01-01', whens)).toEqual({ before: 4, during: [], after: null });
    });
});

describe('distanceFrom', () => {
    it('counts whole years by anniversaries', () => {
        expect(distanceFrom('1990-05-14')).toMatchObject({ side: 'before', years: 18 });
        expect(distanceFrom('1991-01-03')).toMatchObject({ side: 'before', years: 18 });
        expect(distanceFrom('1991-01-04')).toMatchObject({ side: 'before', years: 17 });
        expect(distanceFrom('2015-05-12')).toMatchObject({ side: 'after', years: 6 });
    });

    it('counts days for the first year either side, and nothing on the day itself', () => {
        expect(distanceFrom('2008-10-31')).toEqual({ side: 'before', years: 0, days: 64 });
        expect(distanceFrom('2009-01-12')).toEqual({ side: 'after', years: 0, days: 9 });
        expect(distanceFrom('2009-01-03')).toEqual({ side: 'same', years: 0, days: 0 });
    });
});

describe('fractionOn', () => {
    it('places a moment on the line and keeps it inside', () => {
        expect(fractionOn(5, 0, 10)).toBe(0.5);
        expect(fractionOn(-5, 0, 10)).toBe(0);
        expect(fractionOn(50, 0, 10)).toBe(1);
        expect(fractionOn(5, 10, 10)).toBe(0);
    });
});

describe('typedPart', () => {
    it('never keeps a month above 12 or a day above 31, and says it refused the digit', () => {
        expect(typedPart('month', '13')).toEqual({ value: '1', full: false, refused: true });
        expect(typedPart('month', '00')).toEqual({ value: '0', full: false, refused: true });
        expect(typedPart('day', '32')).toEqual({ value: '3', full: false, refused: true });
        expect(typedPart('month', '12')).toEqual({ value: '12', full: true, refused: false });
        expect(typedPart('day', '31')).toEqual({ value: '31', full: true, refused: false });
    });

    it('pads a first digit that can only start one number, and moves on', () => {
        expect(typedPart('month', '2')).toEqual({ value: '02', full: true, refused: false });
        expect(typedPart('month', '1')).toEqual({ value: '1', full: false, refused: false });
        expect(typedPart('day', '4')).toEqual({ value: '04', full: true, refused: false });
        expect(typedPart('day', '3')).toEqual({ value: '3', full: false, refused: false });
    });

    it('keeps digits only, and four of them for the year', () => {
        expect(typedPart('day', '1a')).toEqual({ value: '1', full: false, refused: false });
        expect(typedPart('year', '19901')).toEqual({ value: '1990', full: true, refused: false });
        expect(typedPart('year', '199')).toEqual({ value: '199', full: false, refused: false });
    });
});

describe('spanBetween', () => {
    it('gives the largest whole unit, in either order', () => {
        expect(spanBetween('1989-06-01', '1990-05-14')).toEqual({ unit: 'month', count: 11 });
        expect(spanBetween('1990-05-14', '1989-05-14')).toEqual({ unit: 'year', count: 1 });
        expect(spanBetween('1990-05-14', '1991-05-13')).toEqual({ unit: 'month', count: 11 });
        expect(spanBetween('2009-01-03', '2009-01-12')).toEqual({ unit: 'day', count: 9 });
        expect(spanBetween('2009-01-31', '2009-02-28')).toEqual({ unit: 'day', count: 28 });
    });
});

describe('sameDayOfYear and nearestStep', () => {
    const whens = ['1991', '1997-03-28', '2009-01-03', '2009-01-12'];

    it('finds day-dated entries on the same day and month, never the birthday itself', () => {
        expect(sameDayOfYear('1985-01-03', whens)).toEqual([2]);
        expect(sameDayOfYear('2009-01-03', whens)).toEqual([]);
        expect(sameDayOfYear('1985-03-28', ['1997-03', '1997-03-28'])).toEqual([1]);
    });

    it('picks the closest entry, counting a whole year as close to a day inside it', () => {
        expect(nearestStep('1991-07-01', whens)).toBe(0);
        expect(nearestStep('2009-01-10', whens)).toBe(3);
        expect(nearestStep('1970-01-01', whens)).toBe(0);
        expect(nearestStep('2026-01-01', whens)).toBe(3);
    });
});

describe('gapFrom', () => {
    it('counts a year-dated step in calendar years, and a month or a day from its edge', () => {
        expect(gapFrom('1989', '1990-05-14')).toEqual({ side: 'before', span: { unit: 'year', count: 1 } });
        expect(gapFrom('1991', '1990-05-14')).toEqual({ side: 'after', span: { unit: 'year', count: 1 } });
        expect(gapFrom('1991-06', '1990-05-14')).toEqual({ side: 'after', span: { unit: 'year', count: 1 } });
        expect(gapFrom('2009-01-12', '2009-01-03')).toEqual({ side: 'after', span: { unit: 'day', count: 9 } });
        expect(gapFrom('2008-10-31', '2009-01-03')).toEqual({ side: 'before', span: { unit: 'month', count: 2 } });
    });

    it('says when the step holds the birthday, and how precisely', () => {
        expect(gapFrom('1990', '1990-05-14')).toEqual({ side: 'during', precision: 'year' });
        expect(gapFrom('1990-05', '1990-05-14')).toEqual({ side: 'during', precision: 'month' });
        expect(gapFrom('1990-05-14', '1990-05-14')).toEqual({ side: 'during', precision: 'day' });
    });
});
