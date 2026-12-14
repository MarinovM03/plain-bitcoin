import {
    BoxGeometry,
    type CanvasTexture,
    Group,
    MathUtils,
    Mesh,
    MeshStandardMaterial,
    type Object3D,
    PerspectiveCamera,
    Scene,
    Vector3,
} from 'three';
import { TOKENS } from '../../styles/tokens.ts';
import type { TrayInput, TrayRole } from '../bus.ts';
import { disposeTree, WHITE } from '../glow.ts';
import { castsAndCatches, KIT, lamp, lightRig, matte, plinth } from '../kit.ts';
import { approach, type Frame, frameOutline, type Machine } from '../machine.ts';
import { texture } from '../print.ts';

const MOST = 90;
const PER_ROW = 22;
/** A tall, narrow box gets shorter rows, so the letters stay big enough to read. */
const NARROW_ROW = 16;
const MOST_ROWS = Math.ceil(MOST / NARROW_ROW);
const STEP = 0.17;
const TILE_W = 0.15;
const TILE_H = 0.21;
const TILE_D = 0.06;
const ROW_DEPTH = 0.36;
const RISE = 0.13;
const LEAN = -0.22;
/** Blank tiles laid out while nothing has been typed. */
const BLANKS = 14;
const DEAL_SECONDS = 0.9;
const SWEEP_SECONDS = 1.6;
const REST_SECONDS = 2.6;

type Part = 'start' | 'body' | 'checksum';
type Look = 'plain' | 'alert' | 'bad' | 'blank';

const PART_OF: Record<TrayRole, Part> = {
    hrp: 'start',
    separator: 'start',
    version: 'start',
    prefix: 'start',
    program: 'body',
    body: 'body',
    unknown: 'body',
    checksum: 'checksum',
};

const INK: Record<TrayRole, string> = {
    hrp: TOKENS.btc,
    prefix: TOKENS.btc,
    separator: TOKENS.inkDim,
    version: TOKENS.inkCool,
    program: TOKENS.ink,
    body: TOKENS.ink,
    checksum: TOKENS.inkWarm,
    unknown: TOKENS.inkDim,
};

function face(char: string, role: TrayRole, look: Look): CanvasTexture {
    return texture(64, 96, (context) => {
        context.fillStyle = look === 'alert' ? TOKENS.btc : TOKENS.well;
        context.fillRect(0, 0, 64, 96);
        if (look === 'blank') {
            context.fillStyle = TOKENS.edge;
            context.fillRect(20, 46, 24, 5);
            return;
        }
        const ink = look === 'alert' ? TOKENS.void : look === 'bad' ? TOKENS.inkDim : INK[role];
        context.fillStyle = look === 'bad' ? TOKENS.btc : ink;
        context.fillRect(0, 86, 64, 10);
        context.fillStyle = ink;
        context.font = `500 56px ${TOKENS.fontMono}`;
        context.fillText(char, 32, 44);
    });
}

/**
 * An address as letter tiles in a stepped tray, one tile per character, each in the colour of its part: the start
 * orange, the version blue, the data white, the checksum warm. A new address is dealt in and a wave runs across it
 * as the checksum is worked out. When it adds up the checksum tiles and the tray's lamps light; a likely typo stands
 * up out of its row.
 */
export function createTray(first: TrayInput, page: boolean): Machine<TrayInput> {
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 60);
    lightRig(scene, 3, 2);
    let stand: Group | null = null;
    let standSize = '';
    const top = plinth(1, 1).top;

    const rack = matte(KIT.metal.clone().multiplyScalar(1.5), 0.55, 0.25);
    const unit = new BoxGeometry(1, 1, 1);
    const tiers = Array.from({ length: MOST_ROWS }, () => {
        const block = castsAndCatches(new Mesh(unit, rack));
        const light = lamp(KIT.orange, 0.1);
        const strip = new Mesh(unit, light);
        scene.add(block, strip);
        return { block, strip, light };
    });

    const textures = new Map<string, { map: CanvasTexture; ink: MeshStandardMaterial; part: Part }>();
    function ink(char: string, role: TrayRole, look: Look): MeshStandardMaterial {
        const id = `${look}:${role}:${char}`;
        const known = textures.get(id);
        if (known) return known.ink;
        const map = face(char, role, look);
        const material = new MeshStandardMaterial({ map, emissive: WHITE, emissiveMap: map, roughness: 0.5 });
        textures.set(id, { map, ink: material, part: PART_OF[role] });
        return material;
    }

    const side = matte(KIT.metal.clone().multiplyScalar(2.2), 0.45, 0.3);
    const geometry = new BoxGeometry(TILE_W, TILE_H, TILE_D);
    const row = new Group();
    scene.add(row);
    const tiles = Array.from({ length: MOST }, () => {
        const mesh = castsAndCatches(new Mesh(geometry, [side, side, side, side, side, side]));
        mesh.visible = false;
        row.add(mesh);
        return mesh;
    });
    const pops = new Float32Array(MOST);

    const anchors: Record<Part, Vector3> = { start: new Vector3(), body: new Vector3(), checksum: new Vector3() };
    const parts: Record<Part, Object3D[]> = { start: [], body: [], checksum: [] };

    let input = first;
    let count = 0;
    let rows = 1;
    let perRow = 1;
    let clock = 0;
    let dealt = 0;
    let room = 0;
    let narrow = false;
    const outline: Vector3[] = [];
    /** Each part's label stands over its first row of tiles, so it covers as few letters as it can. */
    const firstLine: Record<Part, number> = { start: 0, body: 0, checksum: 0 };
    const onFirstLine: Record<Part, number> = { start: 0, body: 0, checksum: 0 };

    function roleAt(i: number): TrayRole {
        return input.state === 'empty' ? 'unknown' : (input.roles[i] ?? 'unknown');
    }

    function lookAt(i: number): Look {
        if (input.state === 'empty') return 'blank';
        if (input.suspect === i) return 'alert';
        const role = roleAt(i);
        return input.checksumBad && role === 'checksum' ? 'bad' : 'plain';
    }

    /** Row `line` of the address, read from the back of the tray to the front. */
    function tierOf(line: number): number {
        return rows - 1 - line;
    }

    function tierZ(tier: number): number {
        return ((rows - 1) / 2 - tier) * ROW_DEPTH;
    }

    function dress(): void {
        const chars = input.state === 'empty' ? Array.from({ length: BLANKS }, () => '') : [...input.chars];
        count = Math.min(MOST, chars.length);
        rows = Math.max(1, Math.ceil(count / (narrow ? NARROW_ROW : PER_ROW)));
        perRow = Math.max(1, Math.ceil(count / rows));
        for (const part of Object.values(parts)) part.length = 0;
        const used = new Set<MeshStandardMaterial>();
        tiles.forEach((tile, i) => {
            tile.visible = i < count;
            if (!tile.visible) return;
            const material = ink(chars[i] ?? '', roleAt(i), lookAt(i));
            used.add(material);
            (tile.material as MeshStandardMaterial[])[4] = material;
            const part = PART_OF[roleAt(i)];
            if (parts[part].length === 0) firstLine[part] = Math.floor(i / perRow);
            parts[part].push(tile);
        });
        for (const [id, { map, ink: material }] of textures)
            if (!used.has(material)) {
                map.dispose();
                material.dispose();
                textures.delete(id);
            }
        const width = perRow * STEP + 0.3;
        tiers.forEach(({ block, strip }, tier) => {
            const shown = tier < rows;
            block.visible = shown;
            strip.visible = shown;
            const height = 0.1 + tier * RISE;
            block.scale.set(width, height, ROW_DEPTH);
            block.position.set(0, top + height / 2, tierZ(tier));
            strip.scale.set(width - 0.1, 0.025, 0.025);
            strip.position.set(0, top + height - 0.03, tierZ(tier) + ROW_DEPTH / 2 + 0.005);
        });
        const standWidth = Math.max(2.4, width + 0.7);
        const standDepth = rows * ROW_DEPTH + 0.8;
        const size = `${standWidth}:${standDepth}`;
        if (size !== standSize) {
            standSize = size;
            if (stand) {
                scene.remove(stand);
                disposeTree(stand);
            }
            stand = plinth(standWidth, standDepth).group;
            scene.add(stand);
        }
        outline.length = 0;
        const high = top + 0.1 + (rows - 1) * RISE + TILE_H + 0.1;
        for (const x of [-standWidth / 2, standWidth / 2])
            for (const z of [-standDepth / 2, standDepth / 2])
                outline.push(new Vector3(x, 0, z), new Vector3(x, high, z));
    }

    function set(next: TrayInput): void {
        const changed =
            next.chars !== input.chars ||
            next.state !== input.state ||
            next.suspect !== input.suspect ||
            next.checksumBad !== input.checksumBad;
        input = next;
        if (!changed) return;
        dress();
        clock = 0;
        dealt = 0;
    }
    dress();

    const aim = new Vector3(0, top + 0.25, 0);
    const direction = new Vector3();

    function frame(frame: Frame): void {
        if (frame.aspect < 1.3 !== narrow) {
            narrow = !narrow;
            dress();
        }
        dealt = frame.still ? DEAL_SECONDS : Math.min(DEAL_SECONDS, dealt + frame.delta);
        clock = frame.still ? SWEEP_SECONDS : (clock + frame.delta) % (SWEEP_SECONDS + REST_SECONDS);
        const sweep = dealt < DEAL_SECONDS ? 0 : Math.min(1, clock / SWEEP_SECONDS);
        const head = sweep * count;
        const settled = sweep >= 1;
        const valid = input.state === 'valid';
        const picked = page ? input.focus : null;

        for (const part of Object.keys(anchors) as Part[]) {
            anchors[part].set(0, 0, 0);
            onFirstLine[part] = 0;
        }
        for (let i = 0; i < count; i += 1) {
            const tile = tiles[i];
            if (!tile) continue;
            const line = Math.floor(i / perRow);
            const inRow = Math.min(perRow, count - line * perRow);
            const column = i - line * perRow;
            const tier = tierOf(line);
            const floor = top + 0.1 + tier * RISE;
            const turn = MathUtils.clamp((dealt / DEAL_SECONDS) * 1.8 - (i / Math.max(1, count)) * 0.8, 0, 1);
            const suspect = input.suspect === i;
            pops[i] = frame.still ? (suspect ? 1 : 0) : approach(pops[i] ?? 0, suspect ? 1 : 0, 6, frame.delta);
            const pop = pops[i] ?? 0;
            const wave = input.state === 'empty' || settled ? 0 : Math.max(0, 1 - Math.abs(i - head) / 2.5);
            const role = roleAt(i);
            const x = (column - (inRow - 1) / 2) * STEP;
            tile.position.set(x, floor + TILE_H / 2 - 0.02 + wave * 0.05 + pop * 0.2, tierZ(tier) + 0.04 + pop * 0.16);
            tile.rotation.set(LEAN + pop * 0.45, (1 - turn) * Math.PI, pop * 0.14);
            const part = PART_OF[role];
            if (line === firstLine[part]) {
                anchors[part].x += x;
                anchors[part].y = floor + TILE_H * 1.3;
                anchors[part].z = tierZ(tier);
                onFirstLine[part] += 1;
            }
        }
        for (const part of Object.keys(anchors) as Part[])
            if (onFirstLine[part] > 0) anchors[part].x /= onFirstLine[part];

        const checked = valid && settled ? 0.35 : 0;
        for (const { ink: material, part } of textures.values()) {
            const rest = picked === part ? 1 : picked ? 0.35 : 0.6;
            material.emissiveIntensity = rest + (part === 'checksum' ? checked : 0);
        }
        const lit = valid && settled ? 1.4 : input.state === 'invalid' ? 0.05 : 0.15;
        for (const { light } of tiers)
            light.emissiveIntensity = frame.still ? lit : approach(light.emissiveIntensity, lit, 5, frame.delta);

        const wantedRoom = page ? (input.room ?? 0) : 0;
        room = frame.still ? wantedRoom : approach(room, wantedRoom, 6, frame.delta);
        const swing = 0.18 + frame.turn + frame.pointer.x * 0.2 + (page ? 0 : Math.sin(frame.seconds * 0.2) * 0.12);
        const rise = MathUtils.clamp(0.5 - frame.pointer.y * 0.1, 0.15, 1);
        direction.set(Math.sin(swing) * Math.cos(rise), Math.sin(rise), Math.cos(swing) * Math.cos(rise));
        frameOutline(camera, frame.aspect, room, outline, aim, direction, 0.9);
    }

    return {
        scene,
        camera,
        anchors,
        parts,
        set,
        frame,
        dispose() {
            for (const { map, ink: material } of textures.values()) {
                map.dispose();
                material.dispose();
            }
            disposeTree(scene);
        },
    };
}
