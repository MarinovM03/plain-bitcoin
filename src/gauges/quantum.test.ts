import { describe, expect, it } from 'vitest';
import { quantumLayout } from './quantum.ts';
import type { Gauge, SceneData } from './types.ts';

const LABELS = {
    privateKey: 'Private key',
    publicKey: 'Public key',
    address: 'Address',
    never: 'never shared',
    hidden: 'hidden',
    onChain: 'on chain',
    keyOnChain: 'on chain since 2021',
    isKey: 'is the key',
    need: 'What a quantum computer would need',
    behind: 'Hidden behind the hash',
};
const VIEW = { width: 330, height: 176, mini: false };
const TALL = { width: 330, height: 288, mini: false };
type Quantum = Extract<SceneData, { id: 'quantum' }>;
const scene = (state: Quantum['state'], history?: Quantum['history']): SceneData => ({
    id: 'quantum',
    state,
    labels: LABELS,
    history,
});
const HISTORY = {
    moves: [
        { time: 1_000, spent: false },
        { time: 2_000, spent: true },
        { time: 5_000, spent: false },
    ],
    since: 1_000,
    labels: {
        title: 'All 3 transactions',
        from: '16 Sept 2021',
        to: '3 Dec 2026',
        since: 'key on chain',
        spent: 'spent',
        received: 'received',
    },
};
const mark = (gauge: Gauge, key: string) => gauge.marks.find((entry) => entry.key === key);
const y = (gauge: Gauge, key: string) => Number(mark(gauge, key)?.attrs.y);

describe('quantum gauge', () => {
    it('tables each key with its state, then when the key went on chain and every move, newest first', () => {
        expect(quantumLayout(scene('hidden'), VIEW).table?.rows).toEqual([
            ['Private key', 'never shared'],
            ['Public key', 'hidden'],
            ['Address', 'on chain'],
        ]);
        const rows = quantumLayout(scene('revealed', HISTORY), TALL).table?.rows ?? [];
        expect(rows[1]).toEqual(['Public key', 'on chain since 2021']);
        expect(rows[3]?.[0]).toBe('Key on chain since');
        expect(rows.slice(4).map((row) => row[1])).toEqual(['received', 'spent', 'received']);
        expect(quantumLayout(scene('empty'), VIEW).table).toBeUndefined();
    });

    it('draws the public key dashed while only its hash is on chain', () => {
        const gauge = quantumLayout(scene('hidden'), VIEW);
        expect(mark(gauge, 'box1')?.attrs.class).toBe('g-ghost');
        expect(mark(gauge, 'state1')?.text).toBe('hidden');
        expect(mark(gauge, 'note')?.text).toBe(LABELS.behind);
        expect(mark(gauge, 'pointer')).toBeUndefined();
    });

    it('fills the public key in orange and points at it once it is on chain', () => {
        for (const state of ['revealed', 'shown'] as const) {
            const gauge = quantumLayout(scene(state), VIEW);
            expect(mark(gauge, 'box1')?.attrs.class).toBe('g-fill--btc');
            expect(mark(gauge, 'note')?.text).toBe(LABELS.need);
            expect(mark(gauge, 'pointer')).toBeDefined();
        }
        expect(mark(quantumLayout(scene('shown'), VIEW), 'state2')?.text).toBe('is the key');
        expect(mark(quantumLayout(scene('revealed'), VIEW), 'state1')?.text).toBe(LABELS.keyOnChain);
        expect(mark(quantumLayout(scene('revealed'), VIEW), 'state2')?.text).toBe('on chain');
    });

    it('lays the transactions on a strip under the boxes, each row clear of the next', () => {
        const gauge = quantumLayout(scene('revealed', HISTORY), TALL);
        expect(gauge.summary).toBe('state=revealed;exposed=true;moves=3');
        expect(gauge.marks.filter((m) => m.key.startsWith('move'))).toHaveLength(3);
        expect(mark(gauge, 'move2')?.attrs.class).toBe('g-dot--btc');
        expect(y(gauge, 'state1')).toBeLessThan(y(gauge, 'history-title'));
        expect(y(gauge, 'history-title')).toBeLessThan(y(gauge, 'since-label') - 12);
        expect(y(gauge, 'since-label')).toBeLessThan(Number(mark(gauge, 'history-axis')?.attrs.y1));
        expect(y(gauge, 'history-from')).toBeLessThanOrEqual(TALL.height);
        expect(Number(mark(gauge, 'legend-spent')?.attrs.cx)).toBeGreaterThan(TALL.width / 2);
    });

    it('drops the since mark when the key went on chain before the transactions read, and the strip on a tile', () => {
        expect(mark(quantumLayout(scene('revealed', { ...HISTORY, since: null }), TALL), 'since')).toBeUndefined();
        const tile = quantumLayout(scene('revealed', HISTORY), { width: 200, height: 90, mini: true });
        expect(tile.summary).toContain('moves=0');
    });

    it('joins public key and address for Taproot, where the address is the key', () => {
        expect(mark(quantumLayout(scene('shown'), VIEW), 'arrow1')?.attrs.class).toBe('g-rule--btc');
        expect(mark(quantumLayout(scene('shown'), VIEW), 'head1')).toBeUndefined();
        expect(mark(quantumLayout(scene('revealed'), VIEW), 'head1')).toBeDefined();
    });

    it('says nothing about the key before an address is in, and keeps every label inside the box', () => {
        const empty = quantumLayout(scene('empty'), VIEW);
        expect(mark(empty, 'note')).toBeUndefined();
        expect(mark(empty, 'state1')).toBeUndefined();
        for (const view of [VIEW, { width: 900, height: 208, mini: false }, { width: 200, height: 90, mini: true }]) {
            const gauge = quantumLayout(scene('revealed'), view);
            for (const entry of gauge.marks) {
                for (const value of Object.values(entry.attrs)) {
                    if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true);
                }
                if (entry.tag === 'text') expect(Number(entry.attrs.y)).toBeLessThanOrEqual(view.height);
            }
        }
        expect(
            quantumLayout(scene('revealed'), { width: 200, height: 90, mini: true }).marks.some(
                (m) => m.tag === 'text',
            ),
        ).toBe(false);
    });
});
