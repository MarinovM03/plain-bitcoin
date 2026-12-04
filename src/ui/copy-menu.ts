import type { ToolId } from '../tools/index.ts';

/** Menu search words, loaded the first time the menu opens. `words` are extra terms a machine answers to. */
export const MENU_SEARCH = {
    none: (query: string) => `No machine matches "${query}". Try fees, price or halving.`,
    words: {
        fees: 'fee fees cost send payment sat vbyte',
        block: 'latest newest pool reward miner fees',
        tx: 'transaction txid mempool queue confirm wait',
        halving: 'reward subsidy era',
        difficulty: 'hashrate retarget adjustment',
        left: 'supply 21 million issued coins',
        miner: 'mine mining hash nonce proof of work',
        stack: 'portfolio holdings worth balance savings',
        convert: 'price dollar euro pound usd eur gbp sats',
        dca: 'dca buy weekly monthly average savings',
        power: 'inflation cpi dollar pound purchasing',
        address: 'validate checksum bech32 type balance',
        quantum: 'public key exposed hidden taproot',
        road: 'history timeline birthday date cypherpunk',
    } satisfies Record<ToolId, string>,
} as const;
