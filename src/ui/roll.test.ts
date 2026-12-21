import { describe, expect, it } from 'vitest';
import { settled } from './roll.ts';

describe('settled', () => {
    it('rolls a first change and one after the last roll has finished', () => {
        expect(settled(undefined, 0)).toBe(true);
        expect(settled(0, 768)).toBe(true);
    });

    it('does not roll a figure that changes again while it is still rolling', () => {
        expect(settled(0, 700)).toBe(false);
        expect(settled(1_000, 1_100)).toBe(false);
    });
});
