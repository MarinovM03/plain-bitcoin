export interface KeptBlock {
    height: number;
    /** Unix seconds. */
    time: number;
}

const KEY = 'plain-bitcoin:last-block';

function storage(): Storage | null {
    try {
        return window.localStorage;
    } catch {
        return null;
    }
}

/** Anything malformed, or dated after `nowMs`, reads as nothing kept. */
export function parseKeptBlock(value: unknown, nowMs: number): KeptBlock | null {
    if (typeof value !== 'object' || value === null) return null;
    const { height, time } = value as Record<string, unknown>;
    if (typeof height !== 'number' || !Number.isSafeInteger(height) || height <= 0) return null;
    if (typeof time !== 'number' || !Number.isFinite(time) || time <= 0 || time * 1000 > nowMs) return null;
    return { height, time };
}

/** The newest block this browser saw live: public chain data, so an offline estimate can start from it. */
export function readLastBlock(nowMs: number): KeptBlock | null {
    try {
        const text = storage()?.getItem(KEY);
        return text ? parseKeptBlock(JSON.parse(text), nowMs) : null;
    } catch {
        return null;
    }
}

export function writeLastBlock(block: KeptBlock): void {
    try {
        storage()?.setItem(KEY, JSON.stringify({ height: block.height, time: block.time }));
    } catch {}
}
