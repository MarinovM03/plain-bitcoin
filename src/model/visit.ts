import { VISIT_GAP_MS } from './holding.ts';

/** What the home page showed at one moment: when, the block height and the dollar price, all live. */
export interface ChainMark {
    at: number;
    height: number;
    usd: number;
}

/** This visit's first reading and the one before it, the only two marks ever kept. */
export interface Visits {
    visit: ChainMark;
    previous: ChainMark | null;
}

export interface SinceVisit {
    blocks: number;
    /** The price now against then, as a fraction: 0.021 is up 2.1%. */
    priceChange: number;
    elapsedMs: number;
}

function parseMark(value: unknown): ChainMark | null {
    if (typeof value !== 'object' || value === null) return null;
    const { at, height, usd } = value as Record<string, unknown>;
    const ok =
        typeof at === 'number' &&
        Number.isFinite(at) &&
        at > 0 &&
        typeof height === 'number' &&
        Number.isSafeInteger(height) &&
        height > 0 &&
        typeof usd === 'number' &&
        Number.isFinite(usd) &&
        usd > 0;
    return ok ? { at, height, usd } : null;
}

/** Reads what this browser kept; anything malformed reads as nothing kept. */
export function parseVisits(value: unknown): Visits | null {
    if (typeof value !== 'object' || value === null) return null;
    const raw = value as Record<string, unknown>;
    const visit = parseMark(raw.visit);
    if (!visit) return null;
    const previous = raw.previous === null ? null : parseMark(raw.previous);
    return { visit, previous: previous && previous.at < visit.at ? previous : null };
}

/** A reading an hour or more after this visit began starts a new visit; the old one becomes the one to compare with. */
export function recordVisit(visits: Visits | null, mark: ChainMark): Visits {
    if (!visits) return { visit: mark, previous: null };
    if (mark.at - visits.visit.at < VISIT_GAP_MS) return visits;
    return { visit: mark, previous: visits.visit };
}

export function sinceVisit(visits: Visits | null, now: ChainMark): SinceVisit | null {
    const then = visits?.previous;
    if (!then) return null;
    return {
        blocks: Math.max(0, now.height - then.height),
        priceChange: now.usd / then.usd - 1,
        elapsedMs: Math.max(0, now.at - then.at),
    };
}
