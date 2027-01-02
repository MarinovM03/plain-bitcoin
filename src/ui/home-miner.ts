import { savedHeader } from '../data/header.ts';
import type { SceneData } from '../gauges/types.ts';
import type { View } from '../hero/bus.ts';
import { targetZeroBits } from '../model/header.ts';
import { createMiner, leadingZeroBits } from '../model/sha256.ts';
import { DEPTHS } from '../tools/miner/protocol.ts';
import { prefersReducedMotion } from '../util/motion.ts';

const HASH_TICK_MS = 150;
const HASHES_PER_TICK = 400;

/**
 * The miner tile hashes for real while it is on screen: the saved header, a few thousand nonces at a time, so the
 * sparks in its well are this browser's own work.
 */
export function hashOnTile(
    slot: HTMLElement,
    view: View<'miner'>,
    draw: (data: SceneData) => void,
    onCount: (count: number) => void,
): () => void {
    const reading = savedHeader();
    const miner = createMiner(reading.header.bytes);
    const needed = targetZeroBits(reading.header.bits);
    let nonce = 0;
    let count = 0;
    let best = -1;
    let visible = false;
    const observer = new IntersectionObserver((entries) => {
        visible = entries.at(-1)?.isIntersecting === true;
    });
    observer.observe(slot);
    const timer = window.setInterval(() => {
        if (!visible || document.hidden || prefersReducedMotion()) return;
        const tally = new Array<number>(DEPTHS).fill(0);
        for (let i = 0; i < HASHES_PER_TICK; i += 1) {
            const zeros = Math.min(DEPTHS - 1, leadingZeroBits(miner.hash(nonce)));
            tally[zeros] = (tally[zeros] ?? 0) + 1;
            if (zeros > best) best = zeros;
            nonce = (nonce + 1) >>> 0;
        }
        count += HASHES_PER_TICK;
        view.set({ needed, best, real: null, tally, focus: null, room: 0 });
        draw({ id: 'miner', needed, best });
        onCount(count);
    }, HASH_TICK_MS);
    view.set({ needed, best, real: null, tally: null, focus: null, room: 0 });
    draw({ id: 'miner', needed, best });
    return () => {
        observer.disconnect();
        window.clearInterval(timer);
    };
}
