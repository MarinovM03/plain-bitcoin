import { detectMode } from './tier.ts';

/** Scenes are handed plain numbers, and the tray the characters of a checked address; never anything secret. */
export interface MinerInput {
    /** Zero bits a hash needs to win a block today. */
    readonly needed: number;
    /** The deepest hash of this visit so far, or -1. */
    readonly best: number;
    /** The real block's own hash depth, once it has been checked. */
    readonly real: number | null;
    /** How many fresh hashes landed at each depth since the last hand-over. */
    readonly tally: readonly number[] | null;
    /** The part the person picked, lit from above; null for none. */
    readonly focus: string | null;
    /** Share of the box's height, from the bottom, the page needs clear for its card; the scene rises above it. */
    readonly room: number;
}

export interface SatsInput {
    readonly sats: number;
    /** The same amount in money, or null when there is no price for the chosen currency. */
    readonly money: number | null;
    readonly symbol: '$' | '€' | '£';
    /** The part the person picked, or null. */
    readonly focus?: string | null;
    /** Share of the box's height, from the bottom, the page needs clear for its card. */
    readonly room?: number;
}

export interface WallInput {
    /** Share of all 21 million already issued, 0 to 1. */
    readonly issued: number;
    /** How far the camera has come in, 0 for the whole stack to 1 for the cube being mined now. */
    readonly zoom?: number | null;
    /** The part the person picked, or null. */
    readonly focus?: string | null;
    /** Share of the box's height, from the bottom, the page needs clear for its card. */
    readonly room?: number;
}

export interface HalvingInput {
    readonly height: number;
    /** The part the person picked, or null. */
    readonly focus?: string | null;
    /** Share of the box's height, from the bottom, the page needs clear for its card. */
    readonly room?: number;
}

export interface QueueInput {
    /** The lowest fee rate in each projected next block, nearest first, in sats per virtual byte. */
    readonly floors: readonly number[];
    /** How full each projected block is, 0 to 1. */
    readonly fills: readonly number[];
    /** Transactions waiting in each projected block. */
    readonly counts: readonly number[];
    /** The followed transaction's fee rate, or null when none is followed. */
    readonly rate: number | null;
    /** Which projected block it reaches, 1 for the next; null when it pays less than all of them. */
    readonly slab: number | null;
    readonly confirmed: boolean;
    /** How many blocks back from the newest the confirmed transaction sits, 0 for the newest. */
    readonly confirmedDepth: number | null;
    /** How full each of the newest mined blocks is, newest first, 0 to 1 of the weight limit. */
    readonly mined: readonly number[];
    /** The newest block's height: when it grows the line slides across. */
    readonly height: number;
    /** 0 shows the whole line; 1 comes close to the followed transaction, or to the next block. */
    readonly zoom?: number;
    /** The part the person picked, or null. */
    readonly focus?: string | null;
    /** Share of the box's height, from the bottom, the page needs clear for its card. */
    readonly room?: number;
}

export interface CrateInput {
    readonly height: number;
    /** One cube per payment, or per a few when the block is very busy; 0 before a block is known. */
    readonly cubes: number;
    /** Cubes in each fee band, lowest rate first; null when the rates were not reported. */
    readonly bands: readonly number[] | null;
    /** In sats. Fees are null when the source did not report them. */
    readonly newCoins: number;
    readonly fees: number | null;
    /** The part the person picked, or null. */
    readonly focus?: string | null;
    /** Share of the box's height, from the bottom, the page needs clear for its card. */
    readonly room?: number;
}

export interface ScaleInput {
    /** Blocks found so far this period, out of 2,016. */
    readonly found: number;
    /** Blocks a ten-minute pace would have found by now; null without an estimate. */
    readonly expected: number | null;
    /** Estimated change of difficulty, in percent; null without an estimate. */
    readonly change: number | null;
    /** The part the person picked, or null. */
    readonly focus?: string | null;
    /** Share of the box's height, from the bottom, the page needs clear for its card. */
    readonly room?: number;
}

export interface ParcelInput {
    /** The payment's size in virtual bytes; 0 before the rates are in. */
    readonly vbytes: number;
    /** What it costs in sats at each wait, fastest first. */
    readonly sats: readonly number[];
    /** The part the person picked, or null. */
    readonly focus?: string | null;
    /** Share of the box's height, from the bottom, the page needs clear for its card. */
    readonly room?: number;
}

export type TrayRole = 'hrp' | 'separator' | 'version' | 'program' | 'checksum' | 'prefix' | 'body' | 'unknown';

export interface TrayInput {
    /** The characters of an address the page has already checked; never anything it took for a secret. */
    readonly chars: string;
    /** The part of the address each character belongs to. */
    readonly roles: readonly TrayRole[];
    readonly state: 'empty' | 'valid' | 'invalid';
    /** The place of a likely typo, when the check can tell. */
    readonly suspect: number | null;
    readonly checksumBad: boolean;
    /** The part the person picked, or null. */
    readonly focus?: string | null;
    /** Share of the box's height, from the bottom, the page needs clear for its card. */
    readonly room?: number;
}

export interface VaultInput {
    /** Where the address's public key stands; empty before an address is typed. */
    readonly state: 'empty' | 'hidden' | 'shown' | 'revealed' | 'unknown';
    /** The part the person picked, or null. */
    readonly focus?: string | null;
    /** Share of the box's height, from the bottom, the page needs clear for its card. */
    readonly room?: number;
}

export interface TrailInput {
    /** Where each step sits on the road, 0 at its first step to 1 for today. */
    readonly stops: readonly number[];
    /** Steps drawn as larger stops. */
    readonly big: readonly number[];
    /** Where each era begins, oldest first. */
    readonly eras: readonly number[];
    readonly genesis: number;
    /** The typed date, or null. */
    readonly you: number | null;
    /** The step that is open, or null. */
    readonly selected: number | null;
}

export interface ShelfInput {
    /** What the cash buys now as a share of what it bought in its year: 1 keeps every box on the shelf. */
    readonly kept: number;
    /** The part the person picked, or null. */
    readonly focus?: string | null;
    /** Share of the box's height, from the bottom, the page needs clear for its card. */
    readonly room?: number;
}

export interface SafeInput {
    readonly sats: number;
    /** The part the person picked, or null. */
    readonly focus?: string | null;
    /** Share of the box's height, from the bottom, the page needs clear for its card. */
    readonly room?: number;
}

export interface ColumnsInput {
    /** When each column was bought, oldest first, in milliseconds. */
    readonly t: readonly number[];
    /** The cash put in by then, one entry per column. */
    readonly invested: readonly number[];
    /** What the bitcoin bought by then was worth, in the same money. */
    readonly worth: readonly number[];
    /** The part the person picked, or null. */
    readonly focus?: string | null;
    /** Share of the box's height, from the bottom, the page needs clear for its card. */
    readonly room?: number;
}

export interface MachineInputs {
    miner: MinerInput;
    sats: SatsInput;
    wall: WallInput;
    halving: HalvingInput;
    queue: QueueInput;
    crate: CrateInput;
    scale: ScaleInput;
    parcel: ParcelInput;
    tray: TrayInput;
    vault: VaultInput;
    trail: TrailInput;
    shelf: ShelfInput;
    safe: SafeInput;
    columns: ColumnsInput;
}

export type MachineId = keyof MachineInputs;

/** Sent on a machine's page box when a tap lands: `detail` names the part it hit, or is null for empty space. */
export const PART_EVENT = 'scene-part';

export interface ViewOptions {
    /** A machine's own page: bigger detail and the pointer turns it. A gallery tile only drifts. */
    readonly page?: boolean;
}

export interface View<K extends MachineId> {
    set(input: MachineInputs[K]): void;
    detach(): void;
}

export interface Handle {
    set(input: unknown): void;
    remove(): void;
}

export interface Stage {
    add(slot: HTMLElement, id: MachineId, input: unknown, options: ViewOptions): Handle;
}

let stage: Promise<Stage | null> | null = null;
let deferred: ((task: () => void) => void) | null = null;

/** The page says when the scenes may load: after first paint, so they never hold up the words. */
export function startStage(after: (task: () => void) => void): void {
    deferred = after;
}

function loadStage(): Promise<Stage | null> {
    // Asked before the import, so a visit that only gets the drawings never downloads the 3D library.
    if (!stage && detectMode() === 'still') {
        document.documentElement.dataset.scene = 'still';
        stage = Promise.resolve(null);
    }
    stage ??= new Promise<void>((resolve) => (deferred ?? ((task) => task()))(resolve))
        .then(() => import('./stage.ts'))
        .then(({ runStage }) => runStage())
        .catch(() => {
            document.documentElement.dataset.scene = 'still';
            return null;
        });
    return stage;
}

/**
 * The one door between the page and the scenes. A page lends the stage an empty box and plain numbers; the stage
 * draws into that box and is never asked anything back.
 */
export function attach<K extends MachineId>(
    slot: HTMLElement,
    id: K,
    input: MachineInputs[K],
    options: ViewOptions = {},
): View<K> {
    let latest: unknown = input;
    let handle: Handle | null = null;
    let gone = false;
    loadStage().then((running) => {
        if (gone || !running) return;
        handle = running.add(slot, id, latest, options);
    });
    return {
        set(next) {
            latest = next;
            handle?.set(next);
        },
        detach() {
            gone = true;
            handle?.remove();
            handle = null;
        },
    };
}
