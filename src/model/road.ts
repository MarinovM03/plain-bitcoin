import { GENESIS_DAY } from './day-block.ts';

export { GENESIS_DAY };
export const EARLIEST_YEAR = 1900;

const DAY_MS = 86_400_000;

export interface DayParts {
    day: string;
    month: string;
    year: string;
}

/** A timeline date: 'YYYY', 'YYYY-MM' or 'YYYY-MM-DD'. A shorter one covers its whole year or month. */
export type When = string;

export type Precision = 'year' | 'month' | 'day';

const pad = (value: number | string) => String(value).padStart(2, '0');

function daysInMonth(year: number, month: number): number {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The day as 'YYYY-MM-DD', or null when the three parts do not make a real date. */
export function parseDay(parts: DayParts): string | null {
    const day = parts.day.trim();
    const month = parts.month.trim();
    const year = parts.year.trim();
    if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) return null;
    const y = Number(year);
    const m = Number(month);
    const d = Number(day);
    if (y < 1000 || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
    return `${year}-${pad(m)}-${pad(d)}`;
}

/** A whole date pasted into one box, day first or ISO, split into its three parts. */
export function splitPasted(text: string): DayParts | null {
    const value = text.trim();
    const iso = /^(\d{4})[-/.\s](\d{1,2})[-/.\s](\d{1,2})$/.exec(value);
    if (iso) return { year: iso[1] ?? '', month: iso[2] ?? '', day: iso[3] ?? '' };
    const dayFirst = /^(\d{1,2})[-/.\s](\d{1,2})[-/.\s](\d{4})$/.exec(value);
    if (dayFirst) return { day: dayFirst[1] ?? '', month: dayFirst[2] ?? '', year: dayFirst[3] ?? '' };
    return null;
}

export function precisionOf(when: When): Precision {
    const parts = when.split('-').length;
    return parts === 3 ? 'day' : parts === 2 ? 'month' : 'year';
}

/** The first and last day a timeline date covers. */
export function periodOf(when: When): { start: string; end: string } {
    const [year = '', month, day] = when.split('-');
    if (day !== undefined) return { start: when, end: when };
    if (month !== undefined) {
        return {
            start: `${year}-${month}-01`,
            end: `${year}-${month}-${pad(daysInMonth(Number(year), Number(month)))}`,
        };
    }
    return { start: `${year}-01-01`, end: `${year}-12-31` };
}

export interface Place {
    /** The entry that ended last before the day. */
    before: number | null;
    /** Entries whose year, month or day contains the day. */
    during: number[];
    /** The first entry to start after the day. */
    after: number | null;
}

/** Where a day falls among timeline dates sorted by when they start. */
export function placeOn(day: string, whens: readonly When[]): Place {
    let before: number | null = null;
    let beforeEnd = '';
    const during: number[] = [];
    let after: number | null = null;
    whens.forEach((when, index) => {
        const { start, end } = periodOf(when);
        if (end < day) {
            if (end >= beforeEnd) {
                before = index;
                beforeEnd = end;
            }
        } else if (start > day) {
            if (after === null) after = index;
        } else {
            during.push(index);
        }
    });
    return { before, during, after };
}

export function dayMs(day: string): number {
    return Date.parse(`${day}T00:00:00Z`);
}

export interface Distance {
    side: 'before' | 'after' | 'same';
    /** Whole years between the two days, counted by anniversaries. */
    years: number;
    days: number;
}

export function distanceFrom(day: string, from: string = GENESIS_DAY): Distance {
    if (day === from) return { side: 'same', years: 0, days: 0 };
    const [early, late] = day < from ? [day, from] : [from, day];
    const years = Number(late.slice(0, 4)) - Number(early.slice(0, 4)) - (late.slice(5) < early.slice(5) ? 1 : 0);
    const days = Math.round((dayMs(late) - dayMs(early)) / DAY_MS);
    return { side: day < from ? 'before' : 'after', years, days };
}

/** How far along the line from start to end a moment sits, 0 to 1. */
export function fractionOn(ms: number, startMs: number, endMs: number): number {
    if (!(endMs > startMs)) return 0;
    return Math.min(1, Math.max(0, (ms - startMs) / (endMs - startMs)));
}

export type DayPart = 'day' | 'month' | 'year';

const PART_MAX = { day: 31, month: 12 } as const;

/**
 * What a box keeps as it is typed into: digits only, never a day above 31 or a month above 12. A first digit that
 * can only start one number ("4" for a day, "2" for a month) is padded, and the box counts as full. `refused` says a
 * second digit was dropped because the number would not exist, so the page can say why.
 */
export function typedPart(part: DayPart, text: string): { value: string; full: boolean; refused: boolean } {
    const digits = text.replace(/\D/g, '');
    if (part === 'year') {
        const value = digits.slice(0, 4);
        return { value, full: value.length === 4, refused: false };
    }
    const max = PART_MAX[part];
    const first = digits.slice(0, 1);
    if (digits.length <= 1) {
        return first !== '' && Number(first) > Math.floor(max / 10)
            ? { value: `0${first}`, full: true, refused: false }
            : { value: first, full: false, refused: false };
    }
    const two = digits.slice(0, 2);
    const number = Number(two);
    if (number < 1 || number > max) return { value: first, full: false, refused: true };
    return { value: two, full: true, refused: false };
}

export interface Span {
    unit: 'year' | 'month' | 'day';
    count: number;
}

/** The time between two days in its largest whole unit: years, else months, else days. */
export function spanBetween(a: string, b: string): Span {
    const [early, late] = a <= b ? [a, b] : [b, a];
    const [ey, em, ed] = early.split('-').map(Number);
    const [ly, lm, ld] = late.split('-').map(Number);
    const months = ((ly ?? 0) - (ey ?? 0)) * 12 + ((lm ?? 0) - (em ?? 0)) - ((ld ?? 0) < (ed ?? 0) ? 1 : 0);
    if (months >= 12) return { unit: 'year', count: Math.floor(months / 12) };
    if (months >= 1) return { unit: 'month', count: months };
    return { unit: 'day', count: Math.round((dayMs(late) - dayMs(early)) / DAY_MS) };
}

export type Gap =
    | { side: 'before'; span: Span }
    | { side: 'after'; span: Span }
    | { side: 'during'; precision: Precision };

/**
 * Where a timeline date sits from a birthday. A date known only to its year counts in calendar years, so "1989"
 * reads as 1 year before a 1990 birthday, not the months from its last day.
 */
export function gapFrom(when: When, birthday: string): Gap {
    const { start, end } = periodOf(when);
    const precision = precisionOf(when);
    const years = (a: string, b: string): Span => ({
        unit: 'year',
        count: Number(b.slice(0, 4)) - Number(a.slice(0, 4)),
    });
    if (end < birthday)
        return { side: 'before', span: precision === 'year' ? years(end, birthday) : spanBetween(end, birthday) };
    if (start > birthday)
        return { side: 'after', span: precision === 'year' ? years(birthday, start) : spanBetween(birthday, start) };
    return { side: 'during', precision };
}

/** Entries dated to a day that falls on the same day and month as the birthday, in another year. */
export function sameDayOfYear(birthday: string, whens: readonly When[]): number[] {
    return whens.flatMap((when, index) =>
        precisionOf(when) === 'day' && when.slice(5) === birthday.slice(5) && when !== birthday ? [index] : [],
    );
}

/** The entry whose start is closest to the day; ties go to the earlier one. */
export function nearestStep(day: string, whens: readonly When[]): number {
    let best = 0;
    let bestGap = Number.POSITIVE_INFINITY;
    whens.forEach((when, index) => {
        const { start, end } = periodOf(when);
        const gap =
            day >= start && day <= end
                ? 0
                : Math.min(Math.abs(dayMs(start) - dayMs(day)), Math.abs(dayMs(end) - dayMs(day)));
        if (gap < bestGap) {
            best = index;
            bestGap = gap;
        }
    });
    return best;
}
