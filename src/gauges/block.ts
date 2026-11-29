import { circle, clamp, finite, gauge, label, labelSize, line, px, rect, safeView } from './marks.ts';
import type { Gauge, Mark, SceneData, Viewport } from './types.ts';

const FLOOR_RATE = 0.1;
/** A fee share too small to see still gets a sliver, so the bar never hides that fees were paid. */
const MIN_FEE_PX = 3;

/**
 * One block's reward, split into the new coins the protocol allowed and the fees its transactions paid, then every fee
 * rate paid on a log scale: lowest to highest, the middle half as a band, the median as a dot.
 */
export function blockLayout(data: SceneData, raw: Viewport): Gauge {
    const view = safeView(raw);
    if (data.id !== 'block') return gauge(view, { rebuild: 'block:none', summary: 'none' });
    const { width: w, height: h, mini } = view;
    const size = labelSize(view);
    const marks: Mark[] = [];

    const bar = mini ? Math.max(8, h * 0.28) : clamp(h * 0.16, 22, 34);
    // Full size stacks top-down at fixed steps and centres the stack, so a tall box never opens a gap in the middle.
    const stack = bar + size * 10.5;
    const top = mini ? 0 : Math.max(0, (h - stack) / 2);
    const barTop = mini ? h * 0.12 : top + size * 1.9;
    const reward = data.fees === null ? data.newCoins : data.newCoins + data.fees;
    const feeWidth =
        data.fees === null || reward <= 0 ? 0 : Math.max(data.fees > 0 ? MIN_FEE_PX : 0, (w * data.fees) / reward);
    marks.push(rect('well', 0, barTop, w, bar, 'g-well'));
    if (reward > 0) marks.push(rect('new', 0, barTop, w - feeWidth, bar, 'g-fill--btc'));
    if (feeWidth > 0) marks.push(rect('fees', w - feeWidth, barTop, feeWidth, bar, 'g-fill--cool'));
    if (!mini) {
        marks.push(label('reward', 0, top + size, data.labels.reward, 'g-label'));
        marks.push(label('reward-value', w, top + size, data.labels.rewardValue, 'g-label g-label--ink', 'end'));
        const under = barTop + bar + size * 1.5;
        marks.push(label('new-label', 0, under, data.labels.newCoins, 'g-label g-label--btc'));
        marks.push(label('fees-label', w, under, data.labels.fees, 'g-label g-label--cool', 'end'));
    }

    const range = data.range;
    let median = 0;
    if (range && range.length >= 2) {
        const low = Math.max(FLOOR_RATE, finite(range[0] ?? 0));
        const high = Math.max(low, finite(range.at(-1) ?? low));
        const span = Math.log(high) - Math.log(low);
        const x = (rate: number) =>
            span <= 0 ? w / 2 : clamp(((Math.log(Math.max(FLOOR_RATE, rate)) - Math.log(low)) / span) * w, 0, w);
        const quarter = Math.floor((range.length - 1) / 4);
        const at = (i: number) => x(finite(range[i] ?? low));
        median = finite(range[Math.floor((range.length - 1) / 2)] ?? low);
        const track = mini ? h * 0.78 : barTop + bar + size * 6.7;
        const band = mini ? Math.max(4, h * 0.1) : 10;
        const dot = mini ? Math.max(3, h * 0.06) : 6;
        marks.push(line('track', 0, track, w, track, 'g-rule g-rule--faint'));
        const bandLeft = at(quarter);
        const bandWidth = at(range.length - 1 - quarter) - bandLeft;
        marks.push(rect('band', bandLeft, track - band / 2, bandWidth, band, 'g-fill--cool'));
        marks.push(line('low', 0, track - band, 0, track + band, 'g-rule'));
        marks.push(line('high', w, track - band, w, track + band, 'g-rule'));
        marks.push(circle('median', x(median), track, dot, 'g-dot--btc'));
        if (!mini) {
            marks.push(label('range', 0, track - size * 2.4, data.labels.range, 'g-label'));
            marks.push(label('range-low', 0, track + size * 1.9, data.labels.low, 'g-label g-label--ink'));
            marks.push(label('range-high', w, track + size * 1.9, data.labels.high, 'g-label g-label--ink', 'end'));
            const mx = x(median);
            const anchor = mx < w * 0.2 ? 'start' : mx > w * 0.8 ? 'end' : 'middle';
            marks.push(
                label('range-median', mx, track - size * 1.1, data.labels.median, 'g-label g-label--btc', anchor),
            );
        }
    }

    return gauge(view, {
        marks,
        rebuild: `block:${range ? range.length : 0}:${data.fees === null ? 'n' : 'f'}`,
        build: 'grow',
        className: 'gauge-block',
        summary: `new=${px(w - feeWidth)};fees=${px(feeWidth)};median=${px(median)}`,
    });
}
