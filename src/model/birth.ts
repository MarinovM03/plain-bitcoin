/** Block 0 was found on this day; anything earlier is before Bitcoin. */
export const GENESIS_DAY = '2009-01-03';
const DAY_SECONDS = 86_400;
/** Readable runs shorter than this in a coinbase are almost always chance bytes, not words. */
const MIN_RUN = 5;
const MAX_MESSAGE = 140;

/** Midnight UTC at the start of a `YYYY-MM-DD` day, in seconds; null for anything that is not a real day. */
export function dayStart(day: string): number | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
    if (!match) return null;
    const [year, month, date] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const ms = Date.UTC(year, month - 1, date);
    const back = new Date(ms);
    if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1 || back.getUTCDate() !== date) return null;
    return ms / 1000;
}

export function dayOf(seconds: number): string {
    return new Date(seconds * 1000).toISOString().slice(0, 10);
}

export function isBeforeBitcoin(day: string): boolean {
    return day < GENESIS_DAY;
}

/** Whether a block's own timestamp falls on the day asked for. Miners set it, so it can be off by up to about two hours. */
export function foundThatDay(blockSeconds: number, day: string): boolean {
    const start = dayStart(day);
    return start !== null && blockSeconds >= start && blockSeconds < start + DAY_SECONDS;
}

/** The data each push in a script carries, or null when the bytes do not parse as a script of pushes. */
function pushes(bytes: readonly number[]): number[][] | null {
    const out: number[][] = [];
    let i = 0;
    while (i < bytes.length) {
        const op = bytes[i] ?? 0;
        let size = 0;
        let skip = 1;
        if (op >= 0x01 && op <= 0x4b) size = op;
        else if (op === 0x4c) [size, skip] = [bytes[i + 1] ?? 0, 2];
        else if (op === 0x4d) [size, skip] = [(bytes[i + 1] ?? 0) | ((bytes[i + 2] ?? 0) << 8), 3];
        else {
            i += 1;
            continue;
        }
        if (i + skip + size > bytes.length) return null;
        out.push(bytes.slice(i + skip, i + skip + size));
        i += skip + size;
    }
    return out;
}

/** At most this many stray characters may sit around a miner's /tag/ for the tag alone to be kept. */
const STRAY = 3;

/** A run that reads as words, cut to its tag or trimmed of stray edges; null for chance bytes. */
function words(run: string): string | null {
    const tag = /\/[^/]*[A-Za-z].*\//.exec(run);
    if (tag && run.length - tag[0].length <= STRAY) return tag[0];
    const trimmed = run.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9.!?)]+$/g, '');
    if (trimmed.length < MIN_RUN || !/[A-Za-z]{3,}/.test(trimmed)) return null;
    const plain = trimmed.replace(/[^A-Za-z0-9 ]/g, '').length / trimmed.length;
    return plain >= 0.8 ? trimmed : null;
}

function readable(bytes: readonly number[]): string[] {
    const runs: string[] = [];
    let run = '';
    for (const byte of [...bytes, 0]) {
        if (byte >= 0x20 && byte <= 0x7e) {
            run += String.fromCharCode(byte);
            continue;
        }
        const kept = run.trim().length >= MIN_RUN ? words(run.trim()) : null;
        if (kept) runs.push(kept);
        run = '';
    }
    return runs;
}

/**
 * The words a miner left in a block's first transaction. Its input script is read push by push, so the length bytes
 * between pieces are never mistaken for letters; a script that does not parse is read as raw bytes instead. Only runs
 * of plain printable characters are kept: the rest is numbers the protocol needs, not text.
 */
export function coinbaseText(hex: string): string | null {
    if (!/^(?:[0-9a-f]{2})+$/i.test(hex)) return null;
    const bytes = Array.from({ length: hex.length / 2 }, (_, i) => Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16));
    const pieces = pushes(bytes) ?? [bytes];
    const text = pieces.flatMap(readable).join(' · ').replace(/\s+/g, ' ');
    if (text === '') return null;
    return text.length > MAX_MESSAGE ? `${text.slice(0, MAX_MESSAGE - 1).trimEnd()}…` : text;
}
