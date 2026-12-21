import type { DcaMarks } from '../../gauges/types.ts';
import { SATS_PER_BTC } from '../../model/convert.ts';
import { buyDays, type DcaResult, dayNumber } from '../../model/dca.ts';
import { isoDayMs } from '../../util/format.ts';

const DAY_MS = 86_400_000;

/** Index of each buy day in the result, plus the as-of day: the last mark is always today's value. */
export function buyIndices(result: DcaResult): number[] {
    const first = dayNumber(result.start);
    const last = dayNumber(result.lastBuy);
    if (first === null || last === null) return [];
    const indices = buyDays(result.frequency, first, last).map((day) => day - first);
    const end = result.points.length - 1;
    return indices.at(-1) === end ? indices : [...indices, end];
}

/**
 * One mark per buy for every series: the gauge, the home tile and the postcard all draw from this. A price after
 * the last close adds one more mark, so the line ends on the figure above.
 */
export function dcaMarks(result: DcaResult): DcaMarks {
    const first = isoDayMs(result.start);
    const marks = buyIndices(result);
    const t = marks.map((i) => first + i * DAY_MS);
    const value = marks.map((i) => result.points[i]?.value ?? 0);
    const invested = marks.map((i) => result.points[i]?.invested ?? 0);
    const lump = marks.map((i) => result.points[i]?.lumpValue ?? 0);
    if (result.pricedAt !== null) {
        t.push(result.pricedAt);
        value.push(result.valueNow);
        invested.push(result.invested);
        lump.push((result.lumpSum.sats * result.priceNow) / SATS_PER_BTC);
    }
    return { t, value, invested, lump };
}
