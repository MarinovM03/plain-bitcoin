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
    isKey: 'is the key',
    need: 'What a quantum computer would need',
    behind: 'Hidden behind the hash',
};
const VIEW = { width: 330, height: 176, mini: false };
const scene = (state: Extract<SceneData, { id: 'quantum' }>['state']): SceneData => ({
    id: 'quantum',
    state,
    labels: LABELS,
});
const mark = (gauge: Gauge, key: string) => gauge.marks.find((entry) => entry.key === key);

describe('quantum gauge', () => {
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
        expect(mark(quantumLayout(scene('revealed'), VIEW), 'state2')?.text).toBe('on chain');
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
