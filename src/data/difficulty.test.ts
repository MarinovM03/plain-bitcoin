import { describe, expect, it, vi } from 'vitest';
import { DIFFICULTY_API, fetchDifficulty, parseDifficulty } from './difficulty.ts';

const ANSWER = {
    progressPercent: 23.86,
    difficultyChange: -8.991192748850397,
    estimatedRetargetDate: 1797087743045,
    remainingBlocks: 1535,
    remainingTime: 1014001045,
    previousRetarget: 7.61371412391162,
    previousTime: 1795756640,
    nextRetargetHeight: 979776,
    timeAvg: 659255,
    adjustedTimeAvg: 660587,
    timeOffset: 0,
    expectedBlocks: 528.5,
};

describe('parseDifficulty', () => {
    it('reads the change, the date, the pace and when the period began', () => {
        expect(parseDifficulty(ANSWER)).toEqual({
            nextHeight: 979_776,
            change: -8.991192748850397,
            estimatedAt: 1797087743045,
            averageMs: 659_255,
            periodStart: 1_795_756_640_000,
            previousChange: 7.61371412391162,
        });
    });

    it('refuses an answer it cannot trust', () => {
        expect(parseDifficulty(null)).toBeNull();
        expect(parseDifficulty({ ...ANSWER, nextRetargetHeight: 979_777 })).toBeNull();
        expect(parseDifficulty({ ...ANSWER, difficultyChange: Number.NaN })).toBeNull();
        expect(parseDifficulty({ ...ANSWER, difficultyChange: 5000 })).toBeNull();
        expect(parseDifficulty({ ...ANSWER, timeAvg: '659255' })).toBeNull();
        expect(parseDifficulty({ ...ANSWER, previousTime: undefined })).toBeNull();
    });

    it('keeps the rest when only the last change is missing', () => {
        expect(parseDifficulty({ ...ANSWER, previousRetarget: null })?.previousChange).toBeNull();
    });
});

describe('fetchDifficulty', () => {
    it('asks mempool.space without cookies or referrer', async () => {
        const fetch = vi.fn(async () => new Response(JSON.stringify(ANSWER)));
        await expect(fetchDifficulty(fetch)).resolves.toMatchObject({ change: -8.991192748850397 });
        expect(fetch).toHaveBeenCalledWith(
            DIFFICULTY_API,
            expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer' }),
        );
    });

    it('fails on an error status or an answer it cannot read', async () => {
        await expect(fetchDifficulty(async () => new Response('', { status: 503 }))).rejects.toThrow();
        await expect(fetchDifficulty(async () => new Response('{}'))).rejects.toThrow();
    });
});
