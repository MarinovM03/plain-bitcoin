/** My stack: words used once its page has loaded. Kept apart from copy.ts so they stay off the first load. */
export const STACK_TEXT = {
    kept: (day: string) => `Kept on this device since ${day}. Changes save as you type.`,
    keepFailed: "This browser won't let the site keep it. Private windows often block it.",
    forgotten: 'Forgotten. Your stack is no longer kept on this device.',
    empty: 'Type how much bitcoin you hold.',
    headline: (amount: string, worth: string) => `${amount} is worth ${worth} now.`,
    up: (money: string, percent: string) => `up ${money} (${percent})`,
    down: (money: string, percent: string) => `down ${money} (${percent})`,
    flat: 'no change',
    sinceVisit: (move: string, day: string) => `That is ${move} since your last visit on ${day}.`,
    sinceSaved: (move: string, day: string) => `That is ${move} since you kept it on ${day}.`,
    notKeptDetail: 'Keep it on this device and your next visit shows how far it moved.',
    rowValue: (money: string, day: string) => `${money} on ${day}`,
    source: (price: string, day: string) => `Price: ${price}. The year: Coin Metrics daily closes to ${day}.`,
} as const;
