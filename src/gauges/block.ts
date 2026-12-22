import { TABLE } from '../ui/copy-table.ts';
import { formatBtcExact } from '../util/format.ts';
import { clamp, gauge, label, labelSize, px, rect, safeView } from './marks.ts';
import type { Gauge, Mark, PictureTable, SceneData, Viewport } from './types.ts';

/** A fee share too small to see still gets a sliver, so the bar never hides that fees were paid. */
const MIN_FEE_PX = 3;
const BAR = 18;
/** IBM Plex Mono's advance width, in ems: enough to tell when two labels would meet. */
const MONO_ADVANCE = 0.6;

type Block = Extract<SceneData, { id: 'block' }>;

function columns(squares: number): number {
    return Math.max(1, Math.ceil(Math.sqrt(squares)));
}

function cut(key: string, x1: number, y1: number, x2: number, y2: number, width: number): Mark {
    return {
        key,
        tag: 'line',
        attrs: { class: 'g-cut', x1: px(x1), y1: px(y1), x2: px(x2), y2: px(y2), 'stroke-width': px(width) },
    };
}

/**
 * Squares fill from the bottom left, row by row, lowest fee rate first, so each band is a layer: a part row, whole
 * rows, a part row. Lines in the plate colour then cut the layers into cells.
 */
function squaresMarks(data: Block, x: number, bottom: number, side: number, cells: boolean): Mark[] {
    if (data.squares <= 0) return [rect('ghost', x, bottom - side, side, side, 'g-ghost')];
    const marks: Mark[] = [];
    const cols = columns(data.squares);
    const rows = Math.ceil(data.squares / cols);
    const pitch = side / cols;
    const row = (key: string, r: number, from: number, to: number, className: string) => {
        if (to <= from) return;
        marks.push(rect(key, x + from * pitch, bottom - (r + 1) * pitch, (to - from) * pitch, pitch, className));
    };
    let start = 0;
    (data.bands ?? [data.squares]).forEach((count, band) => {
        const end = Math.min(data.squares, start + Math.max(0, count));
        const tone = data.bands ? `g-tone g-tone--${band}` : 'g-tone g-tone--plain';
        if (end > start) {
            const first = Math.floor(start / cols);
            const last = Math.floor((end - 1) / cols);
            const tail = ((end - 1) % cols) + 1;
            if (first === last) {
                row(`b${band}-a`, first, start % cols, tail, tone);
            } else {
                row(`b${band}-a`, first, start % cols, cols, tone);
                const whole = last - first - 1;
                if (whole > 0) marks.push(rect(`b${band}-b`, x, bottom - last * pitch, side, whole * pitch, tone));
                row(`b${band}-c`, last, 0, tail, tone);
            }
        }
        start = end;
    });
    if (cells && pitch >= 2.5) {
        // Whole-pixel lines of a whole-pixel width: a fractional one renders one or two pixels wide and reads as stripes.
        const top = bottom - rows * pitch;
        const width = pitch >= 8 ? 2 : 1;
        const at = (value: number) => Math.round(value) + (width === 1 ? 0.5 : 0);
        for (let c = 1; c < cols; c++) {
            const lineX = at(x + c * pitch);
            marks.push(cut(`v${c}`, lineX, top, lineX, bottom, width));
        }
        for (let r = 1; r < rows; r++) {
            const lineY = at(bottom - r * pitch);
            marks.push(cut(`h${r}`, x, lineY, x + side, lineY, width));
        }
    }
    return marks;
}

/** One block: a square per transaction coloured by the fee rate it paid, the key to those colours, and the reward. */
export function blockLayout(data: SceneData, raw: Viewport): Gauge {
    const view = safeView(raw);
    if (data.id !== 'block') return gauge(view, { rebuild: 'block:none', summary: 'none' });
    const { width: w, height: h, mini } = view;
    const cols = data.squares > 0 ? columns(data.squares) : 0;
    const rebuild = `block:${cols}:${data.bands ? 'b' : 'n'}`;
    const summary = (side: number, fees: number) =>
        `squares=${data.squares};cols=${cols};side=${px(side)};bands=${(data.bands ?? []).join(',')};fees=${px(fees)}`;

    if (mini) {
        const side = Math.min(w, h);
        return gauge(view, {
            marks: squaresMarks(data, (w - side) / 2, h, side, false),
            rebuild,
            build: 'grow',
            className: 'gauge-block',
            summary: summary(side, 0),
        });
    }

    const size = labelSize(view);
    const bandRows = data.bands ? data.labels.bands.length : 0;
    const spread = (pitch: number, under: number, gap: number) => {
        const key = bandRows > 0 ? size * 2 + bandRows * size * pitch : 0;
        const reward = size * 1.6 + BAR + size * under;
        return { rowPitch: size * pitch, gap: size * gap, key, column: key > 0 ? key + size * gap + reward : reward };
    };
    const roomy = spread(2.1, 3.4, 2);
    // A short box, such as a tile on a phone, sets its rows closer and leaves out the two labels under the bar.
    const tight = roomy.column > h;
    const { rowPitch, gap, key: keyHeight, column } = tight ? spread(1.5, 0, 1.2) : roomy;
    const keyRows = keyHeight > 0 ? bandRows : 0;
    const besideWidth = clamp(w * 0.4, 200, 280);
    const besideSide = Math.max(0, Math.min(h, w - besideWidth - gap * 1.5));
    const underSide = Math.max(0, Math.min(w, h - column - gap));
    // The key goes beside the squares or under them, whichever leaves the bigger block.
    const wide = besideSide > underSide;
    const keyWidth = wide ? besideWidth : w;
    const side = wide ? besideSide : underSide;
    const content = wide ? Math.max(side, column) : side + gap + column;
    const top = Math.max(0, (h - content) / 2);
    const marks = squaresMarks(data, 0, top + side, side, true);

    const kx = wide ? w - keyWidth : 0;
    let y = wide ? top : top + side + gap;
    if (keyRows > 0) {
        marks.push(label('key', kx, y + size, data.labels.key, 'g-label'));
        for (let tone = keyRows - 1; tone >= 0; tone--) {
            const band = data.labels.bands[tone];
            if (!band) continue;
            const middle = y + size * 2 + (keyRows - 1 - tone) * rowPitch + rowPitch / 2;
            marks.push(rect(`k${tone}`, kx, middle - size / 2, size, size, `g-tone g-tone--${tone}`));
            marks.push(label(`kn${tone}`, kx + size + 8, middle + size * 0.35, band.name, 'g-label'));
            marks.push(label(`kr${tone}`, w, middle + size * 0.35, band.rates, 'g-label g-label--ink', 'end'));
        }
        y += keyHeight + gap;
    }

    const barWidth = w - kx;
    const reward = data.fees === null ? data.newCoins : data.newCoins + data.fees;
    const feeWidth =
        data.fees === null || reward <= 0
            ? 0
            : Math.max(data.fees > 0 ? MIN_FEE_PX : 0, (barWidth * data.fees) / reward);
    const barTop = y + size * 1.6;
    marks.push(label('reward', kx, y + size, data.labels.reward, 'g-label'));
    marks.push(label('reward-value', w, y + size, data.labels.rewardValue, 'g-label g-label--ink', 'end'));
    marks.push(rect('well', kx, barTop, barWidth, BAR, 'g-well'));
    if (reward > 0) marks.push(rect('new', kx, barTop, barWidth - feeWidth, BAR, 'g-fill--btc'));
    if (feeWidth > 0) marks.push(rect('fees', w - feeWidth, barTop, feeWidth, BAR, 'g-fill--cool'));
    if (!tight) {
        const under = barTop + BAR + size * 1.5;
        const fits = (data.labels.newCoins.length + data.labels.fees.length + 2) * size * MONO_ADVANCE <= barWidth;
        marks.push(label('new-label', kx, under, data.labels.newCoins, 'g-label g-label--btc'));
        marks.push(
            label('fees-label', w, fits ? under : under + size * 1.5, data.labels.fees, 'g-label g-label--cool', 'end'),
        );
    }

    return gauge(view, {
        marks,
        rebuild,
        build: 'grow',
        className: 'gauge-block',
        summary: summary(side, feeWidth),
        table: blockTable(data),
    });
}

function blockTable(data: Block): PictureTable | undefined {
    if (data.squares === 0) return undefined;
    const bands = data.bands
        ? data.labels.bands.map((band) => [TABLE.block.band(band.name), TABLE.block.rates(band.rates)])
        : [];
    return {
        head: [TABLE.item, TABLE.value],
        rows: [
            ...bands,
            [data.labels.reward, data.labels.rewardValue],
            [TABLE.block.newCoins, formatBtcExact(data.newCoins)],
            [TABLE.block.fees, data.fees === null ? TABLE.notReported : formatBtcExact(data.fees)],
        ],
    };
}
