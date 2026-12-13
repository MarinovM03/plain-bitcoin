/** The most coins each stack is drawn with: a block's whole reward, and the fee on one step of the parcel counter. */
export const REWARD_COINS = 400;
export const FEE_COINS = 48;

/** How many sats one coin of a stack stands for: the smallest round step that keeps `sats` within `most` coins. */
export function coinWorth(sats: number, most: number): number {
    if (!(sats > 0) || !(most > 0)) return 1;
    for (let power = 1; ; power *= 10) {
        for (const step of [1, 2, 5]) if (sats / (step * power) <= most) return step * power;
    }
}
