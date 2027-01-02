import type { ToolId } from '../tools/index.ts';

/** What each tool does, in a few short lines. Kept apart from copy.ts so it loads with the page, not the first one. */
export const INFO: Record<ToolId, readonly string[]> = {
    miner: [
        'This page reads the 80-byte header of the newest real block from mempool.space.',
        'Your device changes one number in it, the nonce, and runs the header through SHA-256 twice. A laptop does that up to about a million times a second, in the background.',
        'Each result is a 256-bit number. The more zero bits it starts with, the rarer it is: every extra zero is twice as hard to get.',
        'Every spark in the well is one of your hashes, dropped to the ring of its zero count. The orange ring is the depth a real block needs today.',
        'Check the real block runs the real winning nonce, so you can watch a real block clear the target.',
        'A block cannot be found this way: the odds above say why.',
    ],
    left: [
        'There will only ever be 21,000,000 bitcoin. New coins appear only as the reward for each new block.',
        'This page reads the newest block height from mempool.space and works out from the issuance schedule how many coins exist.',
        'Each cube of the stack is 10,000 bitcoin. Orange cubes are mined, the glowing one is being mined now and the glass ones are still to come.',
        'Drag the zoom to go from all 21 million in to the cube being mined now.',
    ],
    halving: [
        'Every 210,000 blocks, about every four years, the new bitcoin paid for each block halves.',
        'This page reads the newest block height from mempool.space and counts the blocks to the next halving.',
        'The date is an estimate: it assumes blocks keep coming at their pace since the last halving, close to one every 10 minutes.',
        'Each ring is one era of the reward, and its step is half as high as the one inside it.',
    ],
    difficulty: [
        'Every 2,016 blocks, about every two weeks, Bitcoin resets how hard it is to find a block, so blocks keep coming about every 10 minutes.',
        'If blocks came faster than that, the next period is harder; if slower, easier. The change is never more than four times either way.',
        'This page counts the blocks from the newest height, and reads the estimate of the change and its date from mempool.space once per new block.',
        'The estimate assumes the pace so far holds until the change.',
    ],
    road: [
        'Bitcoin was not one idea. It joined public keys, signatures, hash trees, time-stamp chains and proof of work, each worked out by others over 30 years.',
        'Every entry links to its source: the paper, the mailing list post, the standard or the block itself. Dates are as precise as the source allows.',
        'The date you type is placed on the road in this browser. For a day from 3 Jan 2009 on, Find the block asks mempool.space for the first block of that day, and only when you tap it.',
    ],
    quantum: [
        'Every coin is locked to a public key. Most addresses show only a hash of that key; the key itself goes on chain when the address spends.',
        'A quantum computer big enough to work back from a public key to its private key does not exist yet. If one is built, coins whose key is already on chain would be the ones exposed.',
        'The address type is read in your browser. Whether the address has spent, and what it holds, comes from mempool.space only when you tap Check on chain.',
    ],
    tx: [
        'Miners fill each block with the transactions that pay the most per byte, so a transaction waits in line by its fee rate.',
        'This page reads the waiting line from mempool.space every 30 seconds while it is open.',
        'Paste a transaction id, or pick a live one, and see where it sits and roughly when it should be mined. It shows as the white cube.',
        'The orange line under the top bar is the same clock: it fills over the ten minutes a block takes on average and empties when one is found.',
        'A transaction id is public on the chain. Nothing else about you is sent.',
    ],
    block: [
        'Every block pays the miner who found it: new coins, set by the protocol, plus the fees of every transaction inside.',
        'The new coins halve every 210,000 blocks. Since April 2024 they are 3.125 BTC a block; the fees rise and fall with how busy the network is.',
        'When a new block lands, this page reads the recent blocks once from mempool.space: their transactions, size, pool and fees. Tap one to look inside it. The new coins are worked out from the height.',
        'Each square is a transaction, lowest fee rate at the bottom. mempool.space gives the rates at seven points, from the lowest to the highest, so each shade is the band between two of them.',
        'A pool is many miners sharing the work and the reward. mempool.space names it from the tag the miner writes into the block.',
    ],
    fees: [
        'Miners pick the transactions that pay the most per byte, so what you need to pay depends on how busy the network is right now.',
        "This page reads mempool.space's recommended fee rates, in sats per virtual byte, every 30 seconds and on every new block.",
        'How much you send does not change the fee. The size of the payment in the block does: your wallet type, the pieces you spend and the addresses you pay. Fee = rate × size.',
        'Every payment you received sits in your wallet as its own piece. To send 0.5 BTC out of pieces of 0.2, it spends three. Paying one person is usually 2 addresses: theirs, and yours for the change.',
        'When the network is busy, waiting longer costs less. When it is quiet, every wait costs about the same.',
    ],
    stack: [
        'Type how much bitcoin you hold to see what it is worth at the live price.',
        "Tap Keep on this device and the amount is saved in this browser's own storage. Your next visit shows how far it moved since the last one.",
        'It never leaves your device. There is no account and no server that could see it. Forget it deletes it.',
        'The chart is your amount valued at each daily close of the last year.',
    ],
    convert: [
        '1 bitcoin is 100,000,000 sats. Sats are how small amounts are counted.',
        'Type in any box and the others follow, at the live price from mempool.space, with CoinGecko if it does not answer.',
        'Offline it uses the last daily close bundled with the site, and says so.',
    ],
    dca: [
        'Buying a fixed amount on a schedule, whatever the price, is called dollar-cost averaging, or DCA.',
        'This page replays your plan on real daily closes (Coin Metrics), from your start month to the latest close.',
        'Each buy gets more bitcoin when the price is low and less when it is high. The orange line is what it was all worth on each day.',
        'Fees are optional: add your exchange fee under More options to see what it costs over the years.',
    ],
    power: [
        'Prices rise over time, so the same cash buys less each year. That is inflation.',
        'This page uses the official consumer price index (US Bureau of Labor Statistics, or the UK Office for National Statistics), bundled with the site.',
        "The orange column is the same money put into bitcoin that month, at the month-end close, and valued at today's close.",
        'Drag back through the years and watch both columns change.',
    ],
    address: [
        'Every Bitcoin address carries a checksum, so most typos are caught before any money moves.',
        'This page checks the address in your browser: its type, its network and its checksum.',
        'Compare two addresses catches a lookalike: scammers send tiny amounts from an address that starts and ends like yours, hoping you copy it later.',
        'Your address is only sent if you tap Look up, which asks mempool.space for its balance.',
        'It never asks for keys or seeds. No honest tool does.',
    ],
};

export const PRIVATE = 'No accounts, no cookies, no analytics: the site collects nothing about you.';
