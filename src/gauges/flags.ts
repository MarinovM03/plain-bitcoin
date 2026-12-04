import { gauge, rect, safeView } from './marks.ts';
import type { Gauge, Mark, SceneData, Viewport } from './types.ts';

const CLASS = { high: 'g-fill--btc', medium: 'g-fill--cool', low: 'g-fill--dim', none: 'g-word' } as const;

/**
 * A message drawn as its words, one bar each in reading order: plain words in the edge colour, flagged ones in the
 * colour of their flag. The character size is the largest that fits the whole message in the box.
 */
export function flagsLayout(data: SceneData, raw: Viewport): Gauge {
    const view = safeView(raw);
    if (data.id !== 'flags') return gauge(view, { rebuild: 'flags:none', summary: 'none' });
    const { width: w, height: h } = view;
    const place = (char: number) => {
        const lineHeight = char * 2.4;
        const spots: { x: number; y: number; width: number }[] = [];
        let x = 0;
        let y = 0;
        for (const word of data.words) {
            const width = word.length * char;
            if (x > 0 && x + width > w) {
                x = 0;
                y += lineHeight;
            }
            spots.push({ x, y, width: Math.min(width, w) });
            x += width + char;
        }
        return { spots, height: y + char * 1.4 };
    };
    let char = 10;
    let laid = place(char);
    while (char > 2 && laid.height > h) {
        char -= 0.5;
        laid = place(char);
    }
    const top = Math.max(0, (h - laid.height) / 2);
    const marks: Mark[] = laid.spots.map((spot, i) => {
        const severity = data.words[i]?.severity ?? null;
        return rect(`w${i}`, spot.x, top + spot.y, spot.width, char * 1.4, CLASS[severity ?? 'none'], {
            rx: char * 0.3,
        });
    });
    const flagged = data.words.filter((word) => word.severity !== null).length;
    return gauge(view, {
        marks,
        rebuild: `flags:${data.words.length}`,
        build: 'draw',
        className: 'gauge-flags',
        summary: `words=${data.words.length};flagged=${flagged};char=${char}`,
    });
}
