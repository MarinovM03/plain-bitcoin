import { HALVING_INTERVAL, subsidy } from '../model/supply.ts';
import { GAUGE } from '../ui/copy-table.ts';
import { formatBtcExact, formatSats } from '../util/format.ts';
import { GRID_DOTS, satsScale } from '../util/sats-scale.ts';
import { cuts, fitCells, part, run } from './cells.ts';
import { clamp, finite, gauge, label, labelSize, rect, safeView } from './marks.ts';
import type { Gauge, Mark, SceneData, Viewport } from './types.ts';

/** One square of the supply, in bitcoin: 210 of them make all 21 million. */
export const SUPPLY_SQUARES = 210;
/** The eras the halving stairs draw, the same ones the page's table lists. */
export const STAIRS = 9;
const MOST_BLOCKS = 8;
/** A drawing never grows past this, so its squares stay squares and not slabs on a wide page. */
const WIDEST = 560;
const TALLEST = 380;

interface Frame {
    x: number;
    y: number;
    w: number;
    h: number;
    size: number;
    view: Viewport;
}

/** The room for the drawing itself, in the middle of the box, with one line of words kept free under it. */
function frame(raw: Viewport): Frame {
    const view = safeView(raw);
    const size = labelSize(view);
    const w = Math.min(view.width, WIDEST);
    const h = Math.max(8, Math.min(view.height, TALLEST) - size * 2.4);
    return { x: (view.width - w) / 2, y: (view.height - Math.min(view.height, TALLEST)) / 2, w, h, size, view };
}

/** What the drawing means, on one line under it. */
function words(f: Frame, bottom: number, left: string, right = '', edge = f.x, span = f.w): Mark[] {
    const y = bottom + f.size * 1.7;
    const marks = [label('words', right ? edge : edge + span / 2, y, left, 'g-label', right ? 'start' : 'middle')];
    if (right) marks.push(label('words-end', edge + span, y, right, 'g-label', 'end'));
    return marks;
}

function squares(f: Frame, total: number) {
    const shape = fitCells(total, f.w, f.h);
    const width = shape.cols * shape.pitch;
    const height = shape.rows * shape.pitch;
    return { shape, x: f.x + (f.w - width) / 2, y: f.y + (f.h - height) / 2, width, height };
}

/** One square for each zero bit a block needs; the ones your best hash reached are lit. */
function miner(data: Extract<SceneData, { id: 'miner' }>, f: Frame): Gauge {
    const needed = clamp(Math.round(data.needed), 1, 256);
    const best = clamp(Math.round(data.best), 0, needed);
    const { shape, x, y, height } = squares(f, needed);
    return gauge(f.view, {
        marks: [
            ...run('well', 0, needed, shape, x, y, 'g-tone--plain'),
            ...run('best', 0, best, shape, x, y, 'g-fill--btc'),
            ...cuts(shape, x, y, needed),
            ...words(
                f,
                y + height,
                data.best < 0 ? GAUGE.miner.none : GAUGE.miner.best(String(best)),
                GAUGE.miner.needed(String(needed)),
            ),
        ],
        rebuild: `miner:${shape.cols}:${needed}`,
        summary: `best=${best};needed=${needed}`,
    });
}

/** The supply as squares of 100,000 BTC: light where mined, orange where still to come. */
function left(data: Extract<SceneData, { id: 'left' }>, f: Frame): Gauge {
    const issued = clamp(data.issued, 0, 1) * SUPPLY_SQUARES;
    const full = Math.floor(issued);
    const { shape, x, y, height } = squares(f, SUPPLY_SQUARES);
    return gauge(f.view, {
        marks: [
            ...run('left', full, SUPPLY_SQUARES, shape, x, y, 'g-fill--btc'),
            ...run('mined', 0, full, shape, x, y, 'g-fill--warm'),
            ...(full < SUPPLY_SQUARES ? [part('part', full, issued - full, shape, x, y, 'g-fill--warm')] : []),
            ...cuts(shape, x, y, SUPPLY_SQUARES),
            ...words(f, y + height, GAUGE.left.key, GAUGE.left.square),
        ],
        rebuild: `left:${shape.cols}`,
        summary: `mined=${full};of=${SUPPLY_SQUARES}`,
    });
}

/** The amount as squares, each worth the power of ten that fits them in one grid. */
function convert(data: Extract<SceneData, { id: 'convert' }>, f: Frame): Gauge {
    const { perDot, filled, partial } = satsScale(finite(data.sats));
    const { shape, x, y, height } = squares(f, GRID_DOTS);
    return gauge(f.view, {
        marks: [
            ...run('well', 0, GRID_DOTS, shape, x, y, 'g-tone--plain'),
            ...run('sats', 0, filled, shape, x, y, 'g-fill--btc'),
            ...(partial > 0 ? [part('part', filled, partial, shape, x, y, 'g-fill--btc')] : []),
            ...cuts(shape, x, y, GRID_DOTS),
            ...words(f, y + height, GAUGE.convert.square(formatSats(perDot))),
        ],
        rebuild: `convert:${shape.cols}`,
        summary: `filled=${filled};each=${perDot}`,
    });
}

/** The reward as stairs, each step half as high as the one before: done, the one now as far as it has come, and the ones ahead. */
function halving(data: Extract<SceneData, { id: 'halving' }>, f: Frame): Gauge {
    const height = Math.max(0, Math.floor(finite(data.height)));
    const era = Math.min(STAIRS - 1, Math.floor(height / HALVING_INTERVAL));
    const progress = clamp((height - era * HALVING_INTERVAL) / HALVING_INTERVAL, 0, 1);
    const gap = 3;
    const step = f.w / STAIRS;
    const marks: Mark[] = [];
    for (let i = 0; i < STAIRS; i += 1) {
        // True to the reward, but never too thin to see.
        const tall = Math.max(2, f.h / 2 ** i);
        const at = [f.x + i * step, f.y + f.h - tall, step - gap, tall] as const;
        marks.push(rect(`step${i}`, ...at, i < era ? 'g-fill--warm' : 'g-tone--plain'));
        if (i === era) marks.push(rect('now', at[0], at[1], at[2] * progress, tall, 'g-fill--btc'));
    }
    marks.push(...words(f, f.y + f.h, GAUGE.halving.now(formatBtcExact(subsidy(height))), GAUGE.halving.step));
    return gauge(f.view, {
        marks,
        rebuild: `halving:${era}`,
        summary: `era=${era + 1};done=${Math.floor(progress * 100)}`,
    });
}

/** The blocks waiting to be mined, next one first: how full each is, the lowest fee rate that gets in, and yours. */
function tx(data: Extract<SceneData, { id: 'tx' }>, f: Frame): Gauge {
    const floors = data.floors.slice(0, MOST_BLOCKS);
    if (floors.length === 0) return waiting(f);
    const step = f.w / floors.length;
    const bar = Math.min(step - 6, 96);
    const top = f.size * 1.8;
    const tall = Math.max(4, f.h - top);
    const marks: Mark[] = [];
    for (const [i, floor] of floors.entries()) {
        const x = f.x + i * step + (step - bar) / 2;
        const full = tall * clamp(data.fills[i] ?? 0, 0, 1);
        const mine = data.slab === i + 1;
        marks.push(rect(`well${i}`, x, f.y + top, bar, tall, 'g-tone--plain'));
        marks.push(rect(`fill${i}`, x, f.y + top + tall - full, bar, full, mine ? 'g-fill--btc' : 'g-fill--cool'));
        const rate = finite(floor).toLocaleString('en-GB', { maximumFractionDigits: floor < 10 ? 1 : 0 });
        marks.push(
            label(`rate${i}`, x + bar / 2, f.y + f.size, rate, mine ? 'g-label g-label--btc' : 'g-label', 'middle'),
        );
    }
    marks.push(...words(f, f.y + f.h, data.slab === null ? GAUGE.tx.next : GAUGE.tx.yours));
    return gauge(f.view, {
        marks,
        rebuild: `tx:${floors.length}`,
        summary: `blocks=${floors.length};yours=${data.slab ?? 'none'}`,
    });
}

/** Three empty bars and the reason: there is nothing true to draw before the first live answer. */
function waiting(f: Frame): Gauge {
    const pitch = f.h / 3;
    const marks = [0, 1, 2].map((i) =>
        rect(`well${i}`, f.x, f.y + i * pitch + pitch * 0.3, f.w, pitch * 0.4, 'g-well'),
    );
    return gauge(f.view, {
        marks: [...marks, ...words(f, f.y + f.h, GAUGE.waiting)],
        rebuild: 'waiting',
        summary: 'waiting',
    });
}

/** The flat drawings of the machines, from the same numbers their 3D scenes are given. */
export function machineLayout(data: SceneData, raw: Viewport): Gauge {
    const f = frame(raw);
    switch (data.id) {
        case 'miner':
            return miner(data, f);
        case 'left':
            return left(data, f);
        case 'convert':
            return convert(data, f);
        case 'halving':
            return halving(data, f);
        case 'tx':
            return tx(data, f);
        default:
            return waiting(f);
    }
}
