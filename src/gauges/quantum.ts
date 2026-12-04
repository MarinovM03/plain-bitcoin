import { TABLE } from '../ui/copy-table.ts';
import { formatShortDay } from '../util/format.ts';
import { circle, clamp, gauge, label, labelSize, line, polyline, rect, safeView } from './marks.ts';
import type { Gauge, Mark, PictureTable, SceneData, Viewport } from './types.ts';

type Quantum = Extract<SceneData, { id: 'quantum' }>;

function keyStates(data: Quantum): [string, string, string] {
    const exposed = data.state === 'shown' || data.state === 'revealed';
    return [
        data.labels.never,
        exposed ? (data.labels.keyOnChain ?? data.labels.onChain) : data.labels.hidden,
        data.state === 'shown' ? data.labels.isKey : data.labels.onChain,
    ];
}

function quantumTable(data: Quantum): PictureTable | undefined {
    if (data.state === 'empty' || data.state === 'unknown') return undefined;
    const states = keyStates(data);
    const names = [data.labels.privateKey, data.labels.publicKey, data.labels.address];
    const rows = names.map((name, i) => [name, states[i] ?? '']);
    const history = data.history;
    if (history) {
        if (history.since !== null) rows.push([TABLE.quantum.since, formatShortDay(history.since * 1000)]);
        const moves = [...history.moves].sort((a, b) => b.time - a.time);
        for (const move of moves)
            rows.push([formatShortDay(move.time * 1000), move.spent ? history.labels.spent : history.labels.received]);
    }
    return { head: [TABLE.item, TABLE.value], rows };
}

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
    const history = !mini && data.history && data.history.moves.length > 0 ? data.history : null;
    const area = history ? Math.max(h * 0.5, h - size * STRIP_ROWS) : h;
    const gap = clamp(w * 0.07, 14, 44);
    const box = (w - gap * 2) / 3;
    const tall = clamp(mini ? h * 0.5 : area * 0.34, 28, 84);
    const above = mini ? 0 : size * 2.6;
    const below = mini ? 0 : size * 2.6;
    const top = Math.max(0, (area - above - tall - below) / 2) + above;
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
        const [, publicState, addressState] = keyStates(data);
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

    if (history) marks.push(...timeStrip(history, w, area, size));

    return gauge(view, {
        marks,
        rebuild: `quantum:${data.state}:${history ? 'history' : 'keys'}`,
        build: 'grow',
        className: 'gauge-quantum',
        summary: `state=${data.state};exposed=${exposed};moves=${history?.moves.length ?? 0}`,
        table: quantumTable(data),
    });
}

type History = NonNullable<Quantum['history']>;

const STRIP_ROWS = 8;
/** IBM Plex Mono advances 0.6em per glyph, so a label's width is known without measuring. */
const MONO_ADVANCE = 0.6;

/** The address's recent transactions on a line from the oldest read to the newest: spends orange, coins in blue. */
function timeStrip(history: History, w: number, top: number, size: number): Mark[] {
    const times = history.moves.map((move) => move.time);
    const first = Math.min(...times);
    const last = Math.max(...times);
    const span = Math.max(1, last - first);
    const inset = 6;
    const x = (time: number) => inset + ((time - first) / span) * (w - inset * 2);
    const titleY = top + size * 1.6;
    const axis = top + size * 5;
    const dot = size * 0.35;
    const receivedX = w - history.labels.received.length * size * MONO_ADVANCE;
    const spentEnd = receivedX - dot * 2 - size * 1.4;
    const spentX = spentEnd - history.labels.spent.length * size * MONO_ADVANCE;
    const marks: Mark[] = [
        label('history-title', 0, titleY, history.labels.title, 'g-label g-label--ink'),
        circle('legend-spent', spentX - dot * 2, titleY - size * 0.35, dot, 'g-dot--btc'),
        label('legend-spent-text', spentX, titleY, history.labels.spent, 'g-label'),
        circle('legend-received', receivedX - dot * 2, titleY - size * 0.35, dot, 'g-dot--cool'),
        label('legend-received-text', receivedX, titleY, history.labels.received, 'g-label'),
        line('history-axis', 0, axis, w, axis, 'g-rule g-rule--faint'),
        label('history-from', 0, axis + size * 2.2, history.labels.from, 'g-label'),
        label('history-to', w, axis + size * 2.2, history.labels.to, 'g-label', 'end'),
    ];
    const ordered = [...history.moves].sort((a, b) => Number(a.spent) - Number(b.spent));
    ordered.forEach((move, i) => {
        marks.push(circle(`move${i}`, x(move.time), axis, 4, move.spent ? 'g-dot--btc' : 'g-dot--cool'));
    });
    if (history.since !== null && history.since >= first && history.since <= last) {
        const at = x(history.since);
        const anchor = at < w * 0.25 ? 'start' : at > w * 0.75 ? 'end' : 'middle';
        marks.push(line('since', at, axis - size * 1.1, at, axis + size * 0.8, 'g-rule--btc'));
        marks.push(label('since-label', at, axis - size * 1.6, history.labels.since, 'g-label g-label--btc', anchor));
    }
    return marks;
}
