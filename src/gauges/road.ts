import { TABLE } from '../ui/copy-table.ts';
import { circle, clamp, gauge, label, labelSize, line, rect, safeView } from './marks.ts';
import type { Gauge, Mark, SceneData, Viewport } from './types.ts';

/** An era's name needs this much room, or it is left out. */
const LABEL_ROOM = 56;

/**
 * The road from 1976 to today on one line, split into its three eras, each a shade lighter than the last, with a stop
 * for every step, larger for the big ones, and a ring on the open one. The typed date is an orange pin with its year.
 */
export function roadLayout(data: SceneData, raw: Viewport): Gauge {
    const view = safeView(raw);
    if (data.id !== 'road') return gauge(view, { rebuild: 'road:none', summary: 'none' });
    const { width: w, height: h, mini } = view;
    const size = labelSize(view);
    const x = (fraction: number) => clamp(fraction, 0, 1) * w;
    const bar = mini ? Math.max(8, h * 0.18) : clamp(h * 0.16, 14, 26);
    const top = mini ? (h - bar) / 2 : Math.max(size * 3.2, (h - bar) / 2);
    const marks: Mark[] = [];

    data.eras.forEach((era, index) => {
        const from = x(era.start);
        const to = x(data.eras[index + 1]?.start ?? 1);
        const last = index === data.eras.length - 1;
        marks.push(
            rect(`era${index}`, from, top, Math.max(0, to - from - (last ? 0 : 2)), bar, `g-era g-era--${index}`),
        );
        if (!mini && to - from >= LABEL_ROOM)
            marks.push(label(`name${index}`, from + 4, top - size * 0.7, era.label, 'g-label'));
    });

    const big = new Set(data.big);
    const middle = top + bar / 2;
    if (!mini && data.selected !== null && data.dots[data.selected] !== undefined) {
        const at = x(data.dots[data.selected] ?? 0);
        marks.push(line('sel-line', at, top - size * 0.4, at, top + bar + size * 0.4, 'g-rule--road'));
        marks.push(circle('sel-ring', at, middle, bar * 0.5 + 3, 'g-ring--road'));
    }
    data.dots.forEach((dot, index) => {
        const radius = mini ? 1.5 : big.has(index) ? 4 : 2.5;
        const className = `g-dot--road${big.has(index) ? ' g-dot--big' : ''}${index === data.selected ? ' g-dot--on' : ''}`;
        marks.push(circle(`dot${index}`, x(dot), middle, radius, className));
    });

    if (!mini) {
        const below = top + bar + size * 1.6;
        marks.push(label('start', 0, below, data.labels.start, 'g-label'));
        marks.push(label('genesis', x(data.genesis), below, data.labels.genesis, 'g-label', 'middle'));
        marks.push(label('now', w, below, data.labels.now, 'g-label g-label--ink', 'end'));
    }

    if (data.you !== null) {
        const at = x(data.you);
        const reach = mini ? 3 : size * 1.2;
        marks.push(line('mark', at, top - reach, at, top + bar + reach, 'g-rule--btc'));
        marks.push(circle('you-dot', at, top + bar / 2, mini ? 3 : 6, 'g-dot--btc'));
        if (!mini) {
            const anchor = at < w * 0.2 ? 'start' : at > w * 0.8 ? 'end' : 'middle';
            marks.push(label('you', at, top + bar + size * 3.4, data.labels.you, 'g-label g-label--btc', anchor));
        }
    }

    return gauge(view, {
        marks,
        rebuild: `road:${data.eras.length}:${data.dots.length}:${data.you === null ? 'line' : 'mark'}`,
        build: 'draw',
        className: 'gauge-road',
        summary: `eras=${data.eras.length};dots=${data.dots.length};you=${data.you === null ? 'none' : data.you.toFixed(3)};sel=${data.selected ?? 'none'}`,
        table: {
            head: [TABLE.road.era, TABLE.road.from, TABLE.road.steps],
            rows: [
                ...data.eras.map((era) => [era.label, era.from, String(era.steps)]),
                ...(data.labels.youYear ? [[TABLE.road.you, data.labels.youYear, '']] : []),
            ],
        },
    });
}
