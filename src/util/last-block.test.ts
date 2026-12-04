import { describe, expect, it } from 'vitest';
import { parseKeptBlock } from './last-block.ts';

const NOW = Date.UTC(2026, 11, 5);

describe('parseKeptBlock', () => {
    it('reads a height and a past time', () => {
        expect(parseKeptBlock({ height: 978_800, time: NOW / 1000 - 600 }, NOW)).toEqual({
            height: 978_800,
            time: NOW / 1000 - 600,
        });
    });

    it('reads anything malformed or from the future as nothing kept', () => {
        for (const value of [
            null,
            'block',
            {},
            { height: '978800', time: 1 },
            { height: 1.5, time: 1 },
            { height: -1, time: 1 },
            { height: 978_800, time: Number.NaN },
            { height: 978_800, time: NOW / 1000 + 60 },
        ]) {
            expect(parseKeptBlock(value, NOW)).toBeNull();
        }
    });
});
