import { clamp, px, rect } from './marks.ts';
import type { Mark } from './types.ts';

export interface Shape {
    cols: number;
    rows: number;
    pitch: number;
}

/** Whole pixels once a square is big enough to show its edges, so every square is the same size. */
export function whole(shape: Shape): Shape {
    return { ...shape, pitch: shape.pitch >= 3 ? Math.floor(shape.pitch) : shape.pitch };
}

/** The columns that make the biggest squares for this many of them in this much room. */
export function fitCells(total: number, width: number, height: number): Shape {
    let best: Shape = { cols: 1, rows: Math.max(1, total), pitch: 0 };
    for (let cols = 1; cols <= total; cols += 1) {
        const rows = Math.ceil(total / cols);
        const pitch = Math.min(width / cols, height / rows);
        if (pitch > best.pitch) best = { cols, rows, pitch };
    }
    return whole(best);
}

/** Squares from `start` to `end` in reading order: a part row, whole rows, a part row. */
export function run(
    key: string,
    start: number,
    end: number,
    shape: Shape,
    x: number,
    y: number,
    className: string,
): Mark[] {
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

/** The part of one square that is filled so far, from its left edge. */
export function part(key: string, index: number, share: number, shape: Shape, x: number, y: number, name: string) {
    const { cols, pitch } = shape;
    const filled = pitch * clamp(share, 0, 1);
    return rect(key, x + (index % cols) * pitch, y + Math.floor(index / cols) * pitch, filled, pitch, name);
}

/** The lines that cut the runs into squares. The last row may be a part row. */
export function cuts(shape: Shape, x: number, y: number, total = shape.cols * shape.rows): Mark[] {
    const { cols, rows, pitch } = shape;
    if (pitch < 3) return [];
    const width = pitch >= 8 ? 2 : 1;
    const at = (value: number) => Math.round(value) + (width === 1 ? 0.5 : 0);
    const tail = total - (rows - 1) * cols;
    const marks: Mark[] = [];
    const cut = (key: string, x1: number, y1: number, x2: number, y2: number): Mark => ({
        key,
        tag: 'line',
        attrs: { class: 'g-cut', x1: px(x1), y1: px(y1), x2: px(x2), y2: px(y2), 'stroke-width': width },
    });
    for (let c = 1; c < cols; c++) {
        const deep = c < tail ? rows : rows - 1;
        marks.push(cut(`v${c}`, at(x + c * pitch), y, at(x + c * pitch), y + deep * pitch));
    }
    for (let r = 1; r < rows; r++) marks.push(cut(`h${r}`, x, at(y + r * pitch), x + cols * pitch, at(y + r * pitch)));
    return marks;
}
