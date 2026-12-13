import { TABLE } from '../ui/copy-table.ts';
import { formatWhole } from '../util/format.ts';
import { clamp, gauge, label, labelSize, line, px, rect, safeView } from './marks.ts';
import type { Gauge, Mark, PictureTable, SceneData, Viewport } from './types.ts';

const PERIOD = 2016;
const TARGET_SECONDS = 600;
/** Every way to lay 2,016 squares out as a full rectangle, from wide to tall. */
const SHAPES = [
    [84, 24],
    [72, 28],
    [63, 32],
    [56, 36],
    [48, 42],
    [42, 48],
    [36, 56],
] as const;
/** The widest a letter of the key is drawn, in px: 12 px IBM Plex Mono (0.6 em) with its 0.03 em spacing. */
const KEY_LETTER = 7.6;

type Difficulty = Extract<SceneData, { id: 'difficulty' }>;

interface Shape {
    cols: number;
    rows: number;
    pitch: number;
}

function shapeFor(width: number, height: number): Shape {
    let best: Shape = { cols: 84, rows: 24, pitch: 0 };
    for (const [cols, rows] of SHAPES) {
        const pitch = Math.min(width / cols, height / rows);
        if (pitch > best.pitch) best = { cols, rows, pitch };
    }
    return { ...best, pitch: best.pitch >= 3 ? Math.floor(best.pitch) : best.pitch };
}

/** Squares from `start` to `end` in reading order: a part row, whole rows, a part row. */
function run(key: string, start: number, end: number, shape: Shape, x: number, y: number, className: string): Mark[] {
    if (end <= start) return [];
    const { cols, pitch } = shape;
    const first = Math.floor(start / cols);
    const last = Math.floor((end - 1) / cols);
    const tail = ((end - 1) % cols) + 1;
    const row = (part: string, r: number, from: number, to: number) =>
        rect(`${key}-${part}`, x + from * pitch, y + r * pitch, (to - from) * pitch, pitch, className);
    if (first === last) return [row('a', first, start % cols, tail)];
    const marks = [row('a', first, start % cols, cols)];
    if (last - first > 1)
        marks.push(rect(`${key}-b`, x, y + (first + 1) * pitch, cols * pitch, (last - first - 1) * pitch, className));
    marks.push(row('c', last, 0, tail));
    return marks;
}

function cuts(shape: Shape, x: number, y: number): Mark[] {
    const { cols, rows, pitch } = shape;
    if (pitch < 3) return [];
    const width = pitch >= 8 ? 2 : 1;
    const at = (value: number) => Math.round(value) + (width === 1 ? 0.5 : 0);
    const marks: Mark[] = [];
    const cut = (key: string, x1: number, y1: number, x2: number, y2: number): Mark => ({
        key,
        tag: 'line',
        attrs: { class: 'g-cut', x1: px(x1), y1: px(y1), x2: px(x2), y2: px(y2), 'stroke-width': width },
    });
    for (let c = 1; c < cols; c++) marks.push(cut(`v${c}`, at(x + c * pitch), y, at(x + c * pitch), y + rows * pitch));
    for (let r = 1; r < rows; r++) marks.push(cut(`h${r}`, x, at(y + r * pitch), x + cols * pitch, at(y + r * pitch)));
    return marks;
}

/**
 * The period's blocks as squares in reading order: orange where found, blue where a 10-minute pace would also have
 * found them by now, light where blocks came ahead of that pace. Then the average block time against the target.
 */
function squares(data: Difficulty, shape: Shape, x: number, y: number): Mark[] {
    const found = clamp(Math.round(data.found), 0, PERIOD);
    const expected = data.expected === null ? found : clamp(Math.round(data.expected), 0, PERIOD);
    return [
        rect('well', x, y, shape.cols * shape.pitch, shape.rows * shape.pitch, 'g-well'),
        ...run('found', 0, Math.min(found, expected), shape, x, y, 'g-fill--btc'),
        ...run('ahead', expected, found, shape, x, y, 'g-fill--warm'),
        ...run('behind', found, expected, shape, x, y, 'g-fill--cool-soft'),
        ...cuts(shape, x, y),
    ];
}

export function difficultyLayout(data: SceneData, raw: Viewport): Gauge {
    const view = safeView(raw);
    if (data.id !== 'difficulty') return gauge(view, { rebuild: 'difficulty:none', summary: 'none' });
    const { width: w, height: h, mini } = view;
    const summary = (shape: Shape) =>
        `found=${data.found};expected=${data.expected === null ? 'none' : Math.round(data.expected)};cols=${shape.cols};pitch=${px(shape.pitch)}`;
    const rebuild = (shape: Shape) =>
        `difficulty:${shape.cols}:${data.expected === null ? 'n' : 'e'}:${data.averageSeconds === null ? 'n' : 'a'}`;

    if (mini) {
        const shape = shapeFor(w, h);
        const x = (w - shape.cols * shape.pitch) / 2;
        const y = (h - shape.rows * shape.pitch) / 2;
        return gauge(view, {
            marks: squares(data, shape, x, y),
            rebuild: rebuild(shape),
            build: 'draw',
            className: 'gauge-difficulty',
            summary: summary(shape),
        });
    }

    const size = labelSize(view);
    const gap = size * 1.4;
    const items = [
        { key: 'found', text: data.labels.found, className: 'g-fill--btc' },
        {
            key: 'gap',
            text: data.labels.gap,
            className: data.expected !== null && data.expected > data.found ? 'g-fill--cool-soft' : 'g-fill--warm',
        },
        { key: 'left', text: data.labels.left, className: 'g-well' },
    ].filter((item) => item.text !== '');
    const placeKey = (span: number) => {
        const placed: { key: string; text: string; className: string; x: number; line: number }[] = [];
        let cursor = 0;
        let lines = 1;
        for (const item of items) {
            const width = size + 6 + item.text.length * KEY_LETTER;
            if (cursor > 0 && cursor + width > span) {
                cursor = 0;
                lines += 1;
            }
            placed.push({ ...item, x: cursor, line: lines - 1 });
            cursor += width + gap;
        }
        return { placed, height: lines * size * 1.9 };
    };
    const bar = 12;
    const paceHeight = data.averageSeconds === null ? 0 : size * 1.6 + bar + size * 1.9;
    const layoutFor = (span: number) => {
        const key = placeKey(span);
        const below = key.height + gap + (paceHeight > 0 ? paceHeight + gap : 0);
        return { key, below, shape: shapeFor(w, Math.max(24, h - below)) };
    };
    // The key and the bar take the grid's width, which in turn depends on how tall the key is: settle it in two passes.
    const first = layoutFor(w);
    const { key, below, shape } = layoutFor(Math.max(first.shape.cols * first.shape.pitch, Math.min(w, 240)));
    const span = Math.max(shape.cols * shape.pitch, Math.min(w, 240));
    const left = Math.max(0, (w - span) / 2);
    const right = left + span;
    const gridHeight = shape.rows * shape.pitch;
    const top = Math.max(0, (h - gridHeight - below) / 2);
    const marks = squares(data, shape, left + (span - shape.cols * shape.pitch) / 2, top);

    let y = top + gridHeight + gap;
    for (const item of key.placed) {
        const middle = y + item.line * size * 1.9 + size * 0.6;
        marks.push(rect(`k-${item.key}`, left + item.x, middle - size / 2, size, size, item.className));
        marks.push(label(`kt-${item.key}`, left + item.x + size + 6, middle + size * 0.35, item.text, 'g-label'));
    }
    y += key.height + gap;

    if (data.averageSeconds !== null) {
        const most = Math.max(TARGET_SECONDS * 1.5, data.averageSeconds * 1.25);
        const barTop = y + size * 1.6;
        const target = left + (TARGET_SECONDS / most) * span;
        marks.push(label('pace', left, y + size, data.labels.pace, 'g-label'));
        marks.push(label('average', right, y + size, data.labels.average, 'g-label g-label--cool', 'end'));
        marks.push(rect('pace-well', left, barTop, span, bar, 'g-well'));
        marks.push(rect('pace-bar', left, barTop, (data.averageSeconds / most) * span, bar, 'g-fill--cool'));
        marks.push(line('target', target, barTop - 4, target, barTop + bar + 4, 'g-rule--btc'));
        const anchor = target > left + span * 0.8 ? 'end' : 'middle';
        marks.push(
            label(
                'target-label',
                target,
                barTop + bar + size * 1.5,
                data.labels.target,
                'g-label g-label--btc',
                anchor,
            ),
        );
    }

    return gauge(view, {
        marks,
        rebuild: rebuild(shape),
        build: 'draw',
        className: 'gauge-difficulty',
        summary: summary(shape),
        table: difficultyTable(data),
    });
}

function difficultyTable(data: Difficulty): PictureTable | undefined {
    if (data.labels.found === '') return undefined;
    const found = clamp(Math.round(data.found), 0, PERIOD);
    const expected = data.expected === null ? found : clamp(Math.round(data.expected), 0, PERIOD);
    const rows = [[TABLE.difficulty.found, formatWhole(found)]];
    if (expected !== found)
        rows.push([
            expected > found ? TABLE.difficulty.behind : TABLE.difficulty.ahead,
            formatWhole(Math.abs(expected - found)),
        ]);
    rows.push([TABLE.difficulty.left, formatWhole(PERIOD - Math.max(found, expected))]);
    if (data.averageSeconds !== null) {
        rows.push([TABLE.difficulty.average, data.labels.average]);
        rows.push([TABLE.difficulty.target, TABLE.difficulty.targetValue]);
    }
    return { head: [TABLE.item, TABLE.value], rows };
}
