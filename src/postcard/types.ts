import type { DcaMarks } from '../gauges/types.ts';

export type PostcardTool =
    | 'home'
    | 'miner'
    | 'left'
    | 'halving'
    | 'difficulty'
    | 'tx'
    | 'fees'
    | 'block'
    | 'power'
    | 'convert'
    | 'dca'
    | 'stack'
    | 'address'
    | 'quantum'
    | 'birth'
    | 'flags';

export type PostcardFormat = 'wide' | 'square';

/** The small drawing on a postcard: made from the same numbers as the answer. */
export type Signature =
    | { kind: 'supply'; issued: number; max: number; undated?: boolean }
    | { kind: 'columns'; cash: number; bitcoin: number; cashLabel: string; bitcoinLabel: string }
    | { kind: 'cells'; sats: number }
    | ({ kind: 'lines' } & DcaMarks)
    | { kind: 'stamp'; type: string; encoding: string; shown: string }
    | { kind: 'well'; best: number; needed: number }
    /** `slab` 0 means confirmed; null means it pays less than every projected block. */
    | { kind: 'queue'; floors: number[]; slab: number | null }
    /** The same payment at every wait, nearest first. */
    | { kind: 'fees'; rows: { name: string; value: string; sats: number }[] }
    /** One block as the page draws it: its squares by fee band, then the reward in sats with the words under its bar. */
    | {
          kind: 'block';
          squares: number;
          bands: number[] | null;
          newCoins: number;
          fees: number | null;
          newLabel: string;
          feesLabel: string;
      }
    /** One difficulty period block by block: found so far, and how many a 10-minute pace would have found. */
    | { kind: 'epoch'; found: number; expected: number | null }
    /** Quantum check: which of the private key, public key and address are on chain. */
    | {
          kind: 'keys';
          state: 'hidden' | 'shown' | 'revealed';
          labels: { privateKey: string; publicKey: string; address: string };
      }
    /** Birth block: every block from 0 to the tip as a line, with one marked. */
    | { kind: 'timeline'; height: number; tip: number }
    /** Red-flag check: the signs found, strongest first, never the message itself. */
    | { kind: 'flags'; items: { title: string; severity: 'high' | 'medium' | 'low' }[] }
    | { kind: 'blank' };

/** One printed answer. Every field is text the page already shows, or data it already drew. */
export interface Postcard {
    tool: PostcardTool;
    /** The route the postcard links back to, e.g. 'dca', or '' for home. */
    route: string;
    kicker: string;
    /** The one huge number, formatted exactly as the page shows it. */
    number: string;
    /** One plain sentence of truth. */
    line: string;
    /** Where every number came from, and as of when. */
    source: string;
    signature: Signature;
    alt: string;
}
