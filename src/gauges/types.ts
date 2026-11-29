import type { Fiat } from '../util/format.ts';

export type SceneId = 'power' | 'dca' | 'stack' | 'address' | 'fees' | 'block';

export type CharRole = 'hrp' | 'separator' | 'version' | 'program' | 'checksum' | 'prefix' | 'body' | 'unknown';

export interface DcaMarks {
    /** Day of each mark, in ms since the epoch, oldest first; the last one is the as-of day. */
    readonly t: readonly number[];
    readonly value: readonly number[];
    readonly invested: readonly number[];
    readonly lump: readonly number[];
}

export type SceneData =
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
          /** In sats. Fees are null when the source did not report them. */
          newCoins: number;
          fees: number | null;
          /** Fee rates paid, sat/vB, lowest to highest. */
          range: readonly number[] | null;
          labels: {
              reward: string;
              rewardValue: string;
              newCoins: string;
              fees: string;
              range: string;
              low: string;
              median: string;
              high: string;
          };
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
 * How a gauge arrives when its structure changes: bars grow from the baseline, lines draw left to right, the sat grid
 * zooms by ten, address characters lock into place. Arriving on a route never animates.
 */
export type Build = 'grow' | 'draw' | 'zoom-in' | 'zoom-out' | 'lock' | 'none';

export interface Gauge {
    /** Size in CSS px; the SVG's viewBox is exactly this, so one unit is one pixel. */
    width: number;
    height: number;
    marks: Mark[];
    /** Same key: the marks morph in place. New key: the gauge is rebuilt and plays its build. */
    rebuild: string;
    build: Build;
    /** Point the zoom grows from, in px. */
    origin: [number, number];
    className: string;
    /** Accessible name for a chart that carries its own meaning; empty means the DOM answer is the description. */
    alt: string;
    /** A short, plain summary of what is drawn, so tests can check the picture against the answer. */
    summary: string;
}

export interface Viewport {
    width: number;
    height: number;
    /** A thumbnail: no labels, just the shape. */
    mini: boolean;
}

export type GaugeLayout = (data: SceneData, view: Viewport) => Gauge;
