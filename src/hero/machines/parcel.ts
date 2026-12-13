import {
    BoxGeometry,
    type CanvasTexture,
    CircleGeometry,
    Group,
    type InstancedMesh,
    MathUtils,
    Mesh,
    MeshStandardMaterial,
    type Object3D,
    PerspectiveCamera,
    PlaneGeometry,
    Scene,
    TorusGeometry,
    Vector3,
} from 'three';
import { SPEEDS, type Speed } from '../../model/fees.ts';
import { TOKENS } from '../../styles/tokens.ts';
import { coinWorth, FEE_COINS } from '../../util/coin-scale.ts';
import type { ParcelInput } from '../bus.ts';
import { coinPool, layCoin, showCoins } from '../coins.ts';
import { disposeTree, WHITE } from '../glow.ts';
import { castsAndCatches, KIT, lamp, lightRig, matte, plinth } from '../kit.ts';
import { approach, type Frame, frameOutline, type Machine } from '../machine.ts';
import { texture } from '../print.ts';

/** How much of its clock face each wait lights: ten minutes, thirty, the whole hour, and none for no rush. */
const FACES: Record<Speed, number> = { next: 1 / 6, halfHour: 1 / 2, hour: 1, noRush: 0 };

/** Each step's coins stand in four towers. */
const TOWERS = 4;
const COIN = 0.19;
const THICK = 0.08;
const SPACING = 0.42;

const STEP_WIDTH = 1.12;
const STEP_RISE = 0.42;
const STEP_DEPTH = 1.35;
const STEPS_X = -0.42;
const SCALE_X = -2.2;
const PLATE = 0.5;

/**
 * The parcel's side in scene units. It grows with the payment but far more slowly than it: the biggest payment the
 * page takes is some 240 times the usual one, and both have to stand on the same plate.
 */
function parcelSide(vbytes: number): number {
    return vbytes > 0 ? Math.min(1.7, 1.02 * (vbytes / 141) ** 0.094) : 0;
}

function readout(vbytes: number): CanvasTexture {
    return texture(512, 112, (context) => {
        context.fillStyle = TOKENS.void;
        context.fillRect(0, 0, 512, 112);
        context.fillStyle = TOKENS.btc;
        context.font = `500 76px ${TOKENS.fontMono}`;
        context.fillText(vbytes > 0 ? `${vbytes.toLocaleString('en-GB')} vB` : '—', 256, 60);
    });
}

/**
 * A parcel counter. The payment is a parcel on a postal scale that reads its size; beside it four steps, one for
 * each wait, carry the coins it costs to send it that fast. All four use the same coins, so they compare by height.
 */
export function createParcel(first: ParcelInput, page: boolean): Machine<ParcelInput> {
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 80);
    lightRig(scene, 4, 2);
    const stand = plinth(7.5, 2.9);
    const top = stand.top;
    stand.group.position.x = 0.15;
    scene.add(stand.group);

    const body = matte(KIT.metal.clone().multiplyScalar(1.7), 0.5, 0.25);
    const base = castsAndCatches(new Mesh(new BoxGeometry(1.7, PLATE - 0.12, 1.5), body));
    base.position.set(SCALE_X, top + (PLATE - 0.12) / 2, 0);
    const steel = matte(KIT.warm.clone().multiplyScalar(0.5), 0.4, 0.4);
    const plate = castsAndCatches(new Mesh(new BoxGeometry(1.85, 0.06, 1.65), steel));
    plate.position.set(SCALE_X, top + PLATE - 0.03, 0);
    let reading = readout(first.vbytes);
    const screenInk = new MeshStandardMaterial({ map: reading, emissive: WHITE, emissiveMap: reading, roughness: 0.4 });
    const screen = new Mesh(new PlaneGeometry(1.3, 0.285), screenInk);
    screen.position.set(SCALE_X, top + (PLATE - 0.12) / 2, 0.755);
    scene.add(base, plate, screen);

    const parcel = new Group();
    parcel.position.set(SCALE_X, top + PLATE, 0);
    const card = matte(KIT.warm, 0.75, 0);
    card.emissive.copy(KIT.warm);
    const tape = matte(KIT.orange, 0.5, 0.1);
    const box = new Mesh(new BoxGeometry(1, 0.8, 1), card);
    const around = new Mesh(new BoxGeometry(0.16, 0.806, 1.006), tape);
    const across = new Mesh(new BoxGeometry(1.006, 0.806, 0.16), tape);
    for (const mesh of [box, around, across]) mesh.position.y = 0.4;
    parcel.add(box, around, across);
    scene.add(castsAndCatches(parcel));

    // The fastest wait stands highest, at the far end from the parcel.
    const steps = SPEEDS.map((name, i) => {
        const place = SPEEDS.length - 1 - i;
        const height = 0.34 + place * STEP_RISE;
        const x = STEPS_X + place * STEP_WIDTH;
        const block = castsAndCatches(new Mesh(new BoxGeometry(STEP_WIDTH - 0.06, height, STEP_DEPTH), body));
        block.position.set(x, top + height / 2, 0);
        const radius = 0.115;
        const ring = new Mesh(new TorusGeometry(radius, 0.012, 6, 40), lamp(KIT.warm, 0.7));
        ring.position.set(x, top + height - 0.16, STEP_DEPTH / 2 + 0.005);
        const turn = FACES[name] * Math.PI * 2;
        const face = new Mesh(new CircleGeometry(radius - 0.02, 40, Math.PI / 2 - turn, turn), lamp(KIT.orange, 1.3));
        face.position.copy(ring.position);
        face.visible = turn > 0;
        const coins = coinPool(FEE_COINS, COIN, THICK, KIT.orange);
        scene.add(block, ring, face, coins);
        return { name, x, floor: top + height, block, coins, at: new Vector3(x, 0, 0), landed: 0, goal: 0 };
    });

    const parcelAt = new Vector3(SCALE_X, 0, 0);
    const anchors: Record<string, Vector3> = { parcel: parcelAt };
    const parts: Record<string, Object3D[]> = { parcel: [parcel, plate, base] };
    for (const step of steps) {
        anchors[step.name] = step.at;
        parts[step.name] = [step.coins, step.block];
    }

    let input = first;
    let side = 0;
    let room = 0;

    function set(next: ParcelInput): void {
        if (next.vbytes !== input.vbytes) {
            reading.dispose();
            reading = readout(next.vbytes);
            screenInk.map = reading;
            screenInk.emissiveMap = reading;
        }
        input = next;
        const worth = coinWorth(Math.max(0, ...next.sats), FEE_COINS);
        steps.forEach((step, i) => {
            step.goal = Math.max(0, next.sats[i] ?? 0) / worth;
        });
    }
    set(first);

    /** Deals the coins round the four towers, so they rise together; answers how high they stand. */
    function stack(coins: InstancedMesh, x: number, floor: number, amount: number): number {
        const count = Math.min(FEE_COINS, Math.ceil(amount - 1e-9));
        for (let i = 0; i < count; i += 1) {
            const tower = i % TOWERS;
            const dx = (tower % 2 ? 0.5 : -0.5) * SPACING;
            const dz = (tower < 2 ? 0.5 : -0.5) * SPACING;
            layCoin(coins, i, x + dx, floor + Math.floor(i / TOWERS) * THICK, dz, THICK, amount - i);
        }
        showCoins(coins, count);
        return Math.ceil(count / TOWERS) * THICK;
    }

    const aim = new Vector3(0.15, top + 0.7, 0);
    const direction = new Vector3();
    const outline = [
        new Vector3(-3.7, 0, 1.55),
        new Vector3(4, 0, 1.55),
        new Vector3(-3.7, 0, -1.55),
        new Vector3(4, 0, -1.55),
        new Vector3(SCALE_X - 0.8, top + PLATE + 1.4, 0),
        new Vector3(STEPS_X + 3 * STEP_WIDTH + 0.4, top + 0.34 + 3 * STEP_RISE + (FEE_COINS / TOWERS) * THICK, 0),
    ];

    function frame(frame: Frame): void {
        const wantedSide = parcelSide(input.vbytes);
        side = frame.still ? wantedSide : approach(side, wantedSide, 6, frame.delta);
        parcel.scale.setScalar(Math.max(0.001, side));
        parcelAt.y = top + PLATE + side * 0.8 + 0.03;
        const picked = page ? input.focus : null;
        for (const step of steps) {
            step.landed = frame.still ? step.goal : approach(step.landed, step.goal, 4.5, frame.delta);
            if (Math.abs(step.landed - step.goal) < 0.02) step.landed = step.goal;
            step.at.y = step.floor + stack(step.coins, step.x, step.floor, step.landed) + 0.03;
            (step.coins.material as MeshStandardMaterial).emissiveIntensity = picked === step.name ? 0.35 : 0.06;
        }
        card.emissiveIntensity = picked === 'parcel' ? 0.3 : 0.03;
        screenInk.emissiveIntensity = picked === 'parcel' ? 1.3 : 0.9;

        const wantedRoom = page ? (input.room ?? 0) : 0;
        room = frame.still ? wantedRoom : approach(room, wantedRoom, 6, frame.delta);
        const swing = -0.28 + frame.turn + frame.pointer.x * 0.22 + (page ? 0 : Math.sin(frame.seconds * 0.15) * 0.1);
        const rise = MathUtils.clamp(0.4 - frame.pointer.y * 0.08, 0.1, 1);
        direction.set(Math.sin(swing) * Math.cos(rise), Math.sin(rise), Math.cos(swing) * Math.cos(rise));
        frameOutline(camera, frame.aspect, room, outline, aim, direction, 0.92);
    }

    return {
        scene,
        camera,
        anchors,
        parts,
        set,
        frame,
        dispose() {
            reading.dispose();
            disposeTree(scene);
            for (const step of steps) step.coins.dispose();
        },
    };
}
