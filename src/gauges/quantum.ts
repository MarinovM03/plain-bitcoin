import { clamp, gauge, label, labelSize, line, polyline, rect, safeView } from './marks.ts';
import type { Gauge, Mark, SceneData, Viewport } from './types.ts';

/**
 * Private key, public key and address, left to right, each made from the one before. The public key is a dashed
 * outline while only its hash is on chain, and solid orange once the key itself is: what a quantum computer would need.
 */
export function quantumLayout(data: SceneData, raw: Viewport): Gauge {
    const view = safeView(raw);
    if (data.id !== 'quantum') return gauge(view, { rebuild: 'quantum:none', summary: 'none' });
    const { width: w, height: h, mini } = view;
    const size = labelSize(view);
    const exposed = data.state === 'shown' || data.state === 'revealed';
    const gap = clamp(w * 0.07, 14, 44);
    const box = (w - gap * 2) / 3;
    const tall = clamp(mini ? h * 0.5 : h * 0.34, 28, 84);
    const above = mini ? 0 : size * 2.6;
    const below = mini ? 0 : size * 2.6;
    const top = Math.max(0, (h - above - tall - below) / 2) + above;
    const middle = top + tall / 2;
    const xs = [0, box + gap, (box + gap) * 2];
    const at = (i: number) => xs[i] ?? 0;
    const marks: Mark[] = [];

    const fills = [
        'g-well',
        exposed ? 'g-fill--btc' : data.state === 'hidden' ? 'g-ghost' : 'g-well',
        'g-fill--cool-soft',
    ];
    const names = [data.labels.privateKey, data.labels.publicKey, data.labels.address];
    for (let i = 0; i < 3; i++) {
        marks.push(rect(`box${i}`, at(i), top, box, tall, fills[i] ?? 'g-well', { rx: 6 }));
        if (!mini) {
            const onOrange = i === 1 && exposed;
            marks.push(
                label(
                    `name${i}`,
                    at(i) + box / 2,
                    middle + size * 0.35,
                    names[i] ?? '',
                    onOrange ? 'g-label g-label--on-btc' : 'g-label g-label--ink',
                    'middle',
                ),
            );
        }
    }

    for (let i = 0; i < 2; i++) {
        const from = at(i) + box + 3;
        const to = at(i + 1) - 3;
        const joined = data.state === 'shown' && i === 1;
        marks.push(line(`arrow${i}`, from, middle, to, middle, joined ? 'g-rule--btc' : 'g-rule'));
        if (!joined) {
            const head = Math.min(6, gap * 0.3);
            marks.push(
                polyline(
                    `head${i}`,
                    [
                        [to - head, middle - head],
                        [to, middle],
                        [to - head, middle + head],
                    ],
                    'g-rule',
                    { fill: 'none' },
                ),
            );
        }
    }

    if (!mini && data.state !== 'empty' && data.state !== 'unknown') {
        const under = top + tall + size * 1.7;
        const publicState = exposed ? data.labels.onChain : data.labels.hidden;
        const addressState = data.state === 'shown' ? data.labels.isKey : data.labels.onChain;
        marks.push(label('state0', at(0) + box / 2, under, data.labels.never, 'g-label', 'middle'));
        marks.push(
            label(
                'state1',
                at(1) + box / 2,
                under,
                publicState,
                exposed ? 'g-label g-label--btc' : 'g-label',
                'middle',
            ),
        );
        marks.push(
            label(
                'state2',
                at(2) + box / 2,
                under,
                addressState,
                data.state === 'shown' ? 'g-label g-label--btc' : 'g-label g-label--cool',
                'middle',
            ),
        );
        const note = exposed ? data.labels.need : data.labels.behind;
        const noteY = top - size * 1.4;
        marks.push(
            label(
                'note',
                clamp(at(1) + box / 2, 0, w),
                noteY,
                note,
                exposed ? 'g-label g-label--btc' : 'g-label',
                'middle',
            ),
        );
        if (exposed)
            marks.push(line('pointer', at(1) + box / 2, noteY + size * 0.4, at(1) + box / 2, top - 2, 'g-rule--btc'));
    }

    return gauge(view, {
        marks,
        rebuild: `quantum:${data.state}`,
        build: 'grow',
        className: 'gauge-quantum',
        summary: `state=${data.state};exposed=${exposed}`,
    });
}
