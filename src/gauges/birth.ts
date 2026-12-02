import { circle, clamp, gauge, label, labelSize, line, rect, safeView } from './marks.ts';
import type { Gauge, Mark, SceneData, Viewport } from './types.ts';

const INTERVAL = 210_000;
/** An era's reward label needs this much room, or it is left out. */
const LABEL_ROOM = 64;

/**
 * Every block from 0 to the tip on one line, split into the eras between halvings, each a shade lighter than the
 * last. The block found on the chosen day is an orange mark with its height.
 */
export function birthLayout(data: SceneData, raw: Viewport): Gauge {
    const view = safeView(raw);
    if (data.id !== 'birth') return gauge(view, { rebuild: 'birth:none', summary: 'none' });
    const { width: w, height: h, mini } = view;
    const size = labelSize(view);
    const tip = Math.max(1, data.tip);
    const x = (height: number) => clamp((height / tip) * w, 0, w);
    const bar = mini ? Math.max(8, h * 0.18) : clamp(h * 0.16, 14, 26);
    const top = mini ? (h - bar) / 2 : Math.max(size * 3.2, (h - bar) / 2);
    const marks: Mark[] = [];

    const eras = Math.floor(tip / INTERVAL) + 1;
    for (let era = 0; era < eras; era++) {
        const from = x(era * INTERVAL);
        const to = x(Math.min(tip, (era + 1) * INTERVAL));
        marks.push(
            rect(
                `era${era}`,
                from,
                top,
                Math.max(0, to - from - (era < eras - 1 ? 2 : 0)),
                bar,
                `g-era g-era--${Math.min(era, 5)}`,
            ),
        );
        const reward = data.labels.rewards[era];
        if (!mini && reward && to - from >= LABEL_ROOM) {
            marks.push(label(`reward${era}`, from + 4, top - size * 0.7, reward, 'g-label'));
        }
    }

    if (!mini) {
        marks.push(label('start', 0, top + bar + size * 1.6, data.labels.start, 'g-label'));
        marks.push(label('now', w, top + bar + size * 1.6, data.labels.now, 'g-label g-label--ink', 'end'));
    }

    if (data.height !== null) {
        const at = x(data.height);
        const reach = mini ? 3 : size * 1.2;
        marks.push(line('mark', at, top - reach, at, top + bar + reach, 'g-rule--btc'));
        marks.push(circle('dot', at, top + bar / 2, mini ? 3 : 6, 'g-dot--btc'));
        if (!mini) {
            const anchor = at < w * 0.2 ? 'start' : at > w * 0.8 ? 'end' : 'middle';
            marks.push(label('you', at, top + bar + size * 3.4, data.labels.you, 'g-label g-label--btc', anchor));
        }
    }

    return gauge(view, {
        marks,
        rebuild: `birth:${eras}:${data.height === null ? 'line' : 'mark'}`,
        build: 'draw',
        className: 'gauge-birth',
        summary: `tip=${tip};height=${data.height ?? 'none'};eras=${eras}`,
    });
}
