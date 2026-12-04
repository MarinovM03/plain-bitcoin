import { describe, expect, it } from 'vitest';
import { HIDDEN_PERCENT, QUANTUM_SUPPLY } from './quantum-supply.ts';

describe('QUANTUM_SUPPLY', () => {
    const { parts } = QUANTUM_SUPPLY;
    const total = parts.reduce((sum, part) => sum + part.millionBtc, 0);

    it('splits the whole issued supply, in shares that add up to 100%', () => {
        expect(parts.reduce((sum, part) => sum + part.percent, 0)).toBeCloseTo(100, 5);
        expect(total).toBeGreaterThan(19.9);
        expect(total).toBeLessThan(21);
    });

    it('gives each share as its amount over the total, to the published decimal', () => {
        for (const part of parts) expect(Math.abs((part.millionBtc / total) * 100 - part.percent)).toBeLessThan(0.06);
    });

    it('leads with the hidden share, dated and sourced over https', () => {
        expect(parts[0].id).toBe('hidden');
        expect(HIDDEN_PERCENT).toBe(parts[0].percent);
        expect(QUANTUM_SUPPLY.asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(new URL(QUANTUM_SUPPLY.source).protocol).toBe('https:');
    });
});
