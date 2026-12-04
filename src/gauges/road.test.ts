import { describe, expect, it } from 'vitest';
import { roadLayout } from './road.ts';
import type { Gauge, SceneData } from './types.ts';

const VIEW = { width: 600, height: 160, mini: false };
const scene = (you: number | null, selected: number | null = null): SceneData => ({
    id: 'road',
    eras: [
        { start: 0, label: 'Ideas', from: '1976', steps: 2 },
        { start: 0.34, label: 'Attempts', from: '1989', steps: 1 },
        { start: 0.64, label: 'Bitcoin', from: '2008', steps: 2 },
    ],
    dots: [0, 0.02, 0.5, 0.66, 0.99],
    big: [3],
    selected,
    genesis: 0.65,
    you,
    labels: { start: '1976', genesis: '2009', now: 'Today', you: 'You: 1990', youYear: you === null ? '' : '1990' },
});
const mark = (gauge: Gauge, key: string) => gauge.marks.find((entry) => entry.key === key);

describe('road gauge', () => {
    it('lists each era with its first year and steps, and the typed date once there is one', () => {
        expect(roadLayout(scene(null), VIEW).table).toEqual({
            head: ['Era', 'From', 'Steps'],
            rows: [
                ['Ideas', '1976', '2'],
                ['Attempts', '1989', '1'],
                ['Bitcoin', '2008', '2'],
            ],
        });
        expect(roadLayout(scene(0.28), VIEW).table?.rows.at(-1)).toEqual(['Your date', '1990', '']);
    });

    it('draws the three eras end to end, a dot per entry, and no mark before a birthday', () => {
        const gauge = roadLayout(scene(null), VIEW);
        expect(gauge.summary).toBe('eras=3;dots=5;you=none;sel=none');
        expect(Number(mark(gauge, 'era1')?.attrs.x)).toBeCloseTo(0.34 * VIEW.width, 1);
        const last = mark(gauge, 'era2');
        expect(Number(last?.attrs.x) + Number(last?.attrs.width)).toBeCloseTo(VIEW.width, 1);
        expect(mark(gauge, 'name2')?.text).toBe('Bitcoin');
        expect(Number(mark(gauge, 'dot2')?.attrs.cx)).toBeCloseTo(300, 1);
        expect(Number(mark(gauge, 'genesis')?.attrs.x)).toBeCloseTo(0.65 * VIEW.width, 1);
        expect(mark(gauge, 'mark')).toBeUndefined();
    });

    it('marks you where your birthday falls, the label kept inside the box', () => {
        const gauge = roadLayout(scene(0.28), VIEW);
        expect(Number(mark(gauge, 'mark')?.attrs.x1)).toBeCloseTo(0.28 * VIEW.width, 1);
        expect(mark(gauge, 'you')?.text).toBe('You: 1990');
        expect(mark(gauge, 'you')?.attrs['text-anchor']).toBe('middle');
        expect(mark(roadLayout(scene(0), VIEW), 'you')?.attrs['text-anchor']).toBe('start');
        expect(mark(roadLayout(scene(1), VIEW), 'you')?.attrs['text-anchor']).toBe('end');
    });

    it('draws the big steps larger and rings the open one without a rebuild', () => {
        const plain = roadLayout(scene(null), VIEW);
        expect(Number(mark(plain, 'dot3')?.attrs.r)).toBeGreaterThan(Number(mark(plain, 'dot2')?.attrs.r));
        expect(mark(plain, 'sel-ring')).toBeUndefined();
        const open = roadLayout(scene(null, 2), VIEW);
        expect(Number(mark(open, 'sel-ring')?.attrs.cx)).toBeCloseTo(300, 1);
        expect(mark(open, 'dot2')?.attrs.class).toContain('g-dot--on');
        expect(open.summary).toBe('eras=3;dots=5;you=none;sel=2');
        expect(open.rebuild).toBe(plain.rebuild);
    });

    it('leaves out era names with no room, and every label in a thumbnail', () => {
        const narrow = roadLayout(scene(0.5), { width: 120, height: 120, mini: false });
        expect(mark(narrow, 'name0')).toBeUndefined();
        const thumb = roadLayout(scene(0.5), { width: 300, height: 100, mini: true });
        expect(thumb.marks.some((entry) => entry.tag === 'text')).toBe(false);
        for (const view of [VIEW, { width: 40, height: 20, mini: false }]) {
            for (const entry of roadLayout(scene(2), view).marks) {
                for (const value of Object.values(entry.attrs)) {
                    if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true);
                }
            }
        }
    });
});
