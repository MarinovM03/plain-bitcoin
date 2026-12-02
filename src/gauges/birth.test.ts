import { describe, expect, it } from 'vitest';
import { birthLayout } from './birth.ts';
import type { Gauge, SceneData } from './types.ts';

const VIEW = { width: 600, height: 160, mini: false };
const REWARDS = ['50 BTC', '25 BTC', '12.5 BTC', '6.25 BTC', '3.125 BTC'];
const scene = (height: number | null, tip = 978_520): SceneData => ({
    id: 'birth',
    height,
    tip,
    labels: { start: 'Block 0', now: 'Now: 978,520', you: 'Your block: 356,002', rewards: REWARDS },
});
const mark = (gauge: Gauge, key: string) => gauge.marks.find((entry) => entry.key === key);

describe('birth gauge', () => {
    it('splits the line into the eras between halvings, in proportion to the blocks in each', () => {
        const gauge = birthLayout(scene(null), VIEW);
        expect(gauge.summary).toBe('tip=978520;height=none;eras=5');
        const first = mark(gauge, 'era0');
        expect(Number(first?.attrs.width) + 2).toBeCloseTo((210_000 / 978_520) * VIEW.width, 1);
        const last = mark(gauge, 'era4');
        expect(Number(last?.attrs.x) + Number(last?.attrs.width)).toBeCloseTo(VIEW.width, 1);
        expect(mark(gauge, 'reward2')?.text).toBe('12.5 BTC');
        expect(mark(gauge, 'mark')).toBeUndefined();
    });

    it('marks the chosen block where its height falls, its label kept inside the box', () => {
        const gauge = birthLayout(scene(356_002), VIEW);
        expect(Number(mark(gauge, 'mark')?.attrs.x1)).toBeCloseTo((356_002 / 978_520) * VIEW.width, 1);
        expect(mark(gauge, 'you')?.attrs['text-anchor']).toBe('middle');
        expect(mark(birthLayout(scene(0), VIEW), 'you')?.attrs['text-anchor']).toBe('start');
        expect(mark(birthLayout(scene(978_520), VIEW), 'you')?.attrs['text-anchor']).toBe('end');
    });

    it('leaves out a reward label with no room, and every label in a thumbnail', () => {
        const narrow = birthLayout(scene(356_002), { width: 300, height: 120, mini: false });
        expect(mark(narrow, 'reward4')).toBeUndefined();
        const thumb = birthLayout(scene(356_002), { width: 300, height: 100, mini: true });
        expect(thumb.marks.some((entry) => entry.tag === 'text')).toBe(false);
        for (const view of [VIEW, { width: 40, height: 20, mini: false }]) {
            for (const entry of birthLayout(scene(5, 0), view).marks) {
                for (const value of Object.values(entry.attrs)) {
                    if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true);
                }
            }
        }
    });
});
