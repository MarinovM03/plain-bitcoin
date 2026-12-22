import type { Fiat } from '../util/format.ts';

export type SceneId =
    | 'power'
    | 'dca'
    | 'stack'
    | 'address'
    | 'fees'
    | 'block'
    | 'difficulty'
    | 'quantum'
    | 'road'
    | 'miner'
    | 'tx'
    | 'halving'
    | 'left'
    | 'convert'
    | 'waiting';

export type CharRole = 'hrp' | 'separator' | 'version' | 'program' | 'checksum' | 'prefix' | 'body' | 'unknown';

export interface DcaMarks {
    /** Day of each mark, in ms since the epoch, oldest first; the last one is the as-of day. */
    readonly t: readonly number[];
    readonly value: readonly number[];
    readonly invested: readonly number[];
    readonly lump: readonly number[];
}

export type SceneData =
    /** Zero bits a block needs, and the most any hash here has reached; -1 before the first hash. */
    | { id: 'miner'; needed: number; best: number }
    /** The projected blocks, next first: the lowest fee rate in each, how full it is, and which one is yours, from 1. */
    | { id: 'tx'; floors: readonly number[]; fills: readonly number[]; slab: number | null }
    | { id: 'halving'; height: number }
    /** Share of all 21 million mined so far, 0 to 1. */
    | { id: 'left'; issued: number }
    | { id: 'convert'; sats: number }
    /** Nothing to draw before the first live answer. */
    | { id: 'waiting' }
    | {
          id: 'power';
          cash: number;
          bitcoin: number;
          cashLabel?: string;
          bitcoinLabel?: string;
          /** What the cash would have to be today to buy what it bought then. */
          needed?: number;
          neededLabel?: string;
          cashThen?: string;
          bitcoinThen?: string;
          thenNote?: string;
      }
    | ({ id: 'dca' | 'stack'; fiat: Fiat; worth: string; alt: string } & DcaMarks)
    | { id: 'fees'; rows: readonly { name: string; value: string; sats: number }[] }
    | {
          id: 'block';
          /** One square per transaction, or per a few when the block is very busy; 0 before a block is known. */
          squares: number;
          /** Squares in each fee band, lowest rate first; null when the rates were not reported. */
          bands: readonly number[] | null;
          /** In sats. Fees are null when the source did not report them. */
          newCoins: number;
          fees: number | null;
          labels: {
              key: string;
              /** One per band, lowest rate first. */
              bands: readonly { name: string; rates: string }[];
              reward: string;
              rewardValue: string;
              newCoins: string;
              fees: string;
          };
      }
    | {
          id: 'road';
          /** Where each era starts, 0 to 1 along the line from 1976 to today. */
          eras: readonly { start: number; label: string; from: string; steps: number }[];
          dots: readonly number[];
          /** Steps drawn as larger stops, by index into dots. */
          big: readonly number[];
          /** The step open under the road, or null. */
          selected: number | null;
          genesis: number;
          /** Where you stand, or null before a birthday is typed. */
          you: number | null;
          labels: { start: string; genesis: string; now: string; you: string; youYear: string };
      }
    | {
          id: 'quantum';
          /** `empty` before an address is in: the three boxes with no state. */
          state: 'hidden' | 'shown' | 'revealed' | 'unknown' | 'empty';
          labels: {
              privateKey: string;
              publicKey: string;
              address: string;
              never: string;
              hidden: string;
              onChain: string;
              /** Under the public key: `onChain`, or with the year when the first spend or first coins were read. */
              keyOnChain?: string | undefined;
              isKey: string;
              need: string;
              behind: string;
          };
          /** The address's most recent confirmed transactions, once the chain is read, and when its key went on chain. */
          history?:
              | {
                    moves: readonly { time: number; spent: boolean }[];
                    since: number | null;
                    labels: {
                        title: string;
                        from: string;
                        to: string;
                        since: string;
                        spent: string;
                        received: string;
                    };
                }
              | undefined;
      }
    | {
          id: 'difficulty';
          /** Blocks found this period, and how many a 10-minute pace would have found; null without an estimate. */
          found: number;
          expected: number | null;
          averageSeconds: number | null;
          labels: { found: string; gap: string; left: string; pace: string; average: string; target: string };
      }
    | {
          id: 'address';
          text: string;
          roles: readonly CharRole[];
          state: 'empty' | 'valid' | 'invalid';
          suspect: number | null;
          checksumBad: boolean;
          kind?: string;
      };

export type MarkTag = 'rect' | 'line' | 'polyline' | 'text' | 'circle';

export type Attrs = Record<string, string | number>;

/** One solid-ink element of a gauge, keyed so a change of value moves the same element instead of a new one. */
export interface Mark {
    key: string;
    tag: MarkTag;
    attrs: Attrs;
    text?: string;
}

/**
 * How a gauge arrives when its structure changes, all on one duration and easing: bars grow from the baseline with
 * their labels fading in after, lines and rows draw left to right, address characters lock into place. Arriving on a
 * route never animates.
 */
export type Build = 'grow' | 'draw' | 'lock' | 'none';

export interface Gauge {
    /** Size in CSS px; the SVG's viewBox is exactly this, so one unit is one pixel. */
    width: number;
    height: number;
    marks: Mark[];
    /** Same key: the marks morph in place. New key: the gauge is rebuilt and plays its build. */
    rebuild: string;
    build: Build;
    className: string;
    /** Accessible name for a chart that carries its own meaning; empty means the DOM answer is the description. */
    alt: string;
    /** A short, plain summary of what is drawn, so tests can check the picture against the answer. */
    summary: string;
    /** The drawn numbers as a table for screen readers; the first cell of each row names it. */
    table?: PictureTable | undefined;
}

export interface PictureTable {
    head: readonly string[];
    rows: readonly (readonly string[])[];
}

export interface Viewport {
    width: number;
    height: number;
    /** A thumbnail: no labels, just the shape. */
    mini: boolean;
}

export type GaugeLayout = (data: SceneData, view: Viewport) => Gauge;
