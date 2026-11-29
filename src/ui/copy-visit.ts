const HOUR_MS = 60 * 60 * 1000;

function ago(ms: number): string {
    const minutes = Math.max(1, Math.floor(ms / 60_000));
    if (ms < HOUR_MS) return `${minutes} min`;
    const hours = Math.floor(ms / HOUR_MS);
    if (hours < 48) return `${hours} h`;
    return `${Math.floor(hours / 24)} days`;
}

/** Since your last visit, on home. Kept apart from copy.ts so it loads after first paint, with the rest of home's extras. */
export const VISIT = {
    line: (elapsedMs: number, blocks: number, priceChange: number) => {
        const found = `${blocks.toLocaleString('en-GB')} ${blocks === 1 ? 'block' : 'blocks'} found`;
        const percent = `${(Math.abs(priceChange) * 100).toLocaleString('en-GB', { maximumFractionDigits: 1 })}%`;
        const price =
            Math.abs(priceChange) < 0.0005 ? 'price unchanged' : `price ${priceChange > 0 ? 'up' : 'down'} ${percent}`;
        return `Since your last visit, ${ago(elapsedMs)} ago: ${found}, ${price}.`;
    },
    forget: 'Forget',
    forgetLabel: 'Forget my visits on this device',
    forgotten: 'Forgotten. Visits are not kept on this device from now on.',
    undo: 'Undo',
    kept: 'Kept again. Your next visit shows what changed.',
} as const;
