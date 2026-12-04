import { type Holding, parseHolding } from '../model/holding.ts';
import { parseVisits, type Visits } from '../model/visit.ts';

/**
 * What the site keeps about you, in this browser and never sent: My stack, only after a tap, and two home readings
 * for Since your last visit, until Forget turns them off. The only other thing written is the newest block seen
 * (`last-block.ts`), which is public chain data.
 */
const KEY = 'plain-bitcoin:my-stack';
const VISITS_KEY = 'plain-bitcoin:visits';

function storage(): Storage | null {
    try {
        return window.localStorage;
    } catch {
        return null;
    }
}

export function readHolding(): Holding | null {
    try {
        const text = storage()?.getItem(KEY);
        return text ? parseHolding(JSON.parse(text)) : null;
    } catch {
        return null;
    }
}

export function writeHolding(holding: Holding): boolean {
    try {
        storage()?.setItem(KEY, JSON.stringify(holding));
        return storage() !== null;
    } catch {
        return false;
    }
}

export function forgetHolding(): void {
    try {
        storage()?.removeItem(KEY);
    } catch {}
}

/** The kept visits, 'off' once Forget was tapped, or null when there are none. */
export function readVisits(): Visits | 'off' | null {
    try {
        const text = storage()?.getItem(VISITS_KEY);
        if (!text) return null;
        const value: unknown = JSON.parse(text);
        if (typeof value === 'object' && value !== null && (value as { off?: unknown }).off === true) return 'off';
        return parseVisits(value);
    } catch {
        return null;
    }
}

export function writeVisits(visits: Visits | 'off'): void {
    try {
        storage()?.setItem(VISITS_KEY, JSON.stringify(visits === 'off' ? { off: true } : visits));
    } catch {}
}

export function clearVisits(): void {
    try {
        storage()?.removeItem(VISITS_KEY);
    } catch {}
}
