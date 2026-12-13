import {
    BoxGeometry,
    Color,
    EdgesGeometry,
    Group,
    InstancedMesh,
    LineBasicMaterial,
    LineSegments,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    PerspectiveCamera,
    Scene,
    Vector3,
} from 'three';
import { coinWorth, REWARD_COINS } from '../../util/coin-scale.ts';
import type { CrateInput } from '../bus.ts';
import { coinPool, layCoin, showCoins } from '../coins.ts';
import { disposeTree } from '../glow.ts';
import { castsAndCatches, KIT, lightRig, matte, metal, plinth, setInstance } from '../kit.ts';
import { approach, type Frame, frameOutline, type Machine } from '../machine.ts';

/** Sixteen each way holds 4,096 cubes, the most squares the page's own drawing uses. */
const SIDE = 16;
const PER_LAYER = SIDE * SIDE;
const CAPACITY = SIDE ** 3;
const PITCH = 0.155;
const CUBE = 0.138;
const INNER = SIDE * PITCH;
const FLOOR = 0.07;
const CRATE_X = -1.15;
/** Cubes still in the air behind the one landing. */
const FALLING = 420;
/** How far the best payers rise out of the pile when they are picked. */
const LIFT = 0.42;

const COIN = 0.17;
const THICK = 0.05;
const TALL = 30;
const ACROSS = 4;
const TOWER = 0.38;
const COINS_X = 1.75;
/** The new coins take up to four rows from the back; the fees begin a row of their own, a little apart. */
const ROWS = 5;
const FEES_GAP = 0.22;
const COIN_POOL = REWARD_COINS + 1;

/** The same steps from the well to the cool ink as the page's squares and the postcard. */
const TONES = [0.24, 0.38, 0.52, 0.66, 0.82, 1].map((share) => KIT.dark.clone().lerp(KIT.cool, share ** 1.6));
const PLAIN = KIT.metal.clone().multiplyScalar(1.6);

/** Where cube `index` lies in the crate: each layer fills from the back row to the front. */
function cubeAt(index: number, out: Vector3): Vector3 {
    const within = index % PER_LAYER;
    return out.set(
        ((within % SIDE) - (SIDE - 1) / 2) * PITCH,
        FLOOR + Math.floor(index / PER_LAYER) * PITCH + CUBE / 2,
        (Math.floor(within / SIDE) - (SIDE - 1) / 2) * PITCH,
    );
}

/**
 * One mined block as an open glass crate. Every cube is a payment, poured in from the lowest fee rate to the
 * highest, so the best payers lie on top. Beside it is what the miner was paid, as coins: orange for the new ones,
 * blue for the fees.
 */
export function createCrate(first: CrateInput, page: boolean): Machine<CrateInput> {
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 80);
    lightRig(scene, 3.6, 2);
    const stand = plinth(5.9, 3.5);
    const top = stand.top;
    scene.add(stand.group);

    const crate = new Group();
    crate.position.set(CRATE_X, top, 0);
    scene.add(crate);
    const size = INNER + 0.08;
    const base = castsAndCatches(new Mesh(new BoxGeometry(size, FLOOR, size), metal()));
    base.position.y = FLOOR / 2;
    const walls = new BoxGeometry(size, INNER + 0.04, size);
    walls.translate(0, FLOOR + (INNER + 0.04) / 2, 0);
    const glass = new Mesh(
        walls,
        new MeshStandardMaterial({
            color: KIT.cool,
            transparent: true,
            opacity: 0.07,
            roughness: 0.2,
            depthWrite: false,
        }),
    );
    const edges = new LineSegments(
        new EdgesGeometry(walls),
        new LineBasicMaterial({ color: KIT.cool, transparent: true, opacity: 0.5 }),
    );
    crate.add(base, glass, edges);

    const ink = matte(new Color(1, 1, 1), 0.5, 0.1);
    ink.emissive.copy(KIT.cool);
    const cubes = castsAndCatches(new InstancedMesh(new BoxGeometry(CUBE, CUBE, CUBE), ink, CAPACITY));
    cubes.frustumCulled = false;
    crate.add(cubes);

    const hidden = new MeshBasicMaterial({ visible: false });
    const pileHit = new Mesh(new BoxGeometry(INNER, 1, INNER), hidden);
    const bestHit = new Mesh(pileHit.geometry, hidden);
    crate.add(pileHit, bestHit);

    const tray = castsAndCatches(
        new Mesh(new BoxGeometry(ACROSS * TOWER + 0.16, FLOOR, ROWS * TOWER + FEES_GAP + 0.16), metal()),
    );
    tray.position.set(COINS_X, top + FLOOR / 2, 0);
    const mint = coinPool(COIN_POOL, COIN, THICK, KIT.orange);
    const paid = coinPool(COIN_POOL, COIN, THICK, KIT.cool);
    scene.add(tray, mint, paid);

    const anchors = { payments: new Vector3(), best: new Vector3(), coins: new Vector3(), fees: new Vector3() };
    const parts = { payments: [pileHit], best: [bestHit], coins: [mint, tray], fees: [paid] };

    let input = first;
    let total = 0;
    let bestFrom = 0;
    let landed = 0;
    let lift = 0;
    let drawn = '';
    let room = 0;

    /** The coins fill their tray tower by tower from the back, the fees after the new ones. */
    function stack(): void {
        const fees = input.fees ?? 0;
        const worth = coinWorth(input.newCoins + fees, REWARD_COINS);
        let row = 0;
        const pile = (coins: InstancedMesh, sats: number, gap: number, anchor: Vector3) => {
            const amount = sats / worth;
            const count = Math.min(COIN_POOL, Math.ceil(amount - 1e-9));
            const back = -((ROWS - 1) * TOWER + FEES_GAP) / 2 + gap + row * TOWER;
            for (let i = 0; i < count; i += 1) {
                const tower = Math.floor(i / TALL);
                const x = COINS_X + ((tower % ACROSS) - (ACROSS - 1) / 2) * TOWER;
                const z = back + Math.floor(tower / ACROSS) * TOWER;
                layCoin(coins, i, x, top + FLOOR + (i % TALL) * THICK, z, THICK, amount - i);
            }
            row += Math.ceil(count / TALL / ACROSS);
            anchor.set(COINS_X - ((ACROSS - 1) / 2) * TOWER, 0, back);
            anchor.y = top + FLOOR + Math.min(TALL, count) * THICK + 0.03;
            showCoins(coins, count);
        };
        pile(mint, input.newCoins, 0, anchors.coins);
        pile(paid, fees, FEES_GAP, anchors.fees);
    }

    function paint(): void {
        const bands = input.bands ?? [total];
        let index = 0;
        bands.forEach((count, band) => {
            const end = Math.min(total, index + Math.max(0, count));
            for (; index < end; index += 1) cubes.setColorAt(index, input.bands ? (TONES[band] ?? KIT.cool) : PLAIN);
        });
        if (cubes.instanceColor) cubes.instanceColor.needsUpdate = true;
    }

    function set(next: CrateInput): void {
        const fresh = next.height !== input.height || total === 0;
        input = next;
        total = Math.min(CAPACITY, Math.max(0, Math.round(next.cubes)));
        bestFrom = next.bands ? total - Math.min(total, next.bands.at(-1) ?? 0) : total;
        landed = fresh ? 0 : Math.min(landed, total);
        drawn = '';
        paint();
        stack();
    }

    const at = new Vector3();
    function pour(): void {
        const key = `${landed}|${lift}`;
        if (key === drawn) return;
        drawn = key;
        const showing = landed < total ? Math.min(total, Math.ceil(landed) + FALLING) : total;
        for (let index = 0; index < showing; index += 1) {
            cubeAt(index, at);
            at.y += Math.max(0, (index - landed) / FALLING) ** 2 * 2.2;
            if (index >= bestFrom) at.y += lift * LIFT;
            setInstance(cubes, index, at, 1);
        }
        cubes.count = showing;
        cubes.instanceMatrix.needsUpdate = true;

        const height = (Math.ceil(total / PER_LAYER) || 1) * PITCH;
        const split = bestFrom < total;
        const bestAt = Math.floor(bestFrom / PER_LAYER) * PITCH;
        pileHit.scale.y = Math.max(0.01, split ? bestAt : height);
        pileHit.position.y = FLOOR + pileHit.scale.y / 2;
        bestHit.scale.y = split ? height - bestAt + 0.01 : 0.001;
        bestHit.position.y = split ? FLOOR + bestAt + lift * LIFT + bestHit.scale.y / 2 : -9;
        anchors.payments.set(CRATE_X - INNER * 0.31, top + FLOOR + height * 0.42, INNER / 2);
        anchors.best.set(CRATE_X + 0.2, top + FLOOR + height + lift * LIFT + 0.02, -0.3);
    }
    set(first);

    const aim = new Vector3(0, top + 0.75, 0);
    const direction = new Vector3();
    const outline = [-1, 1].flatMap((side) => [
        new Vector3(side * 3, 0, 1.8),
        new Vector3(side * 3, 0, -1.8),
        new Vector3(CRATE_X + (side * size) / 2, top + INNER + 0.35, size / 2),
        new Vector3(CRATE_X + (side * size) / 2, top + INNER + 0.35, -size / 2),
    ]);

    function frame(frame: Frame): void {
        landed = frame.still ? total : approach(landed, total, 3, frame.delta);
        if (total - landed < 1) landed = total;
        const picked = page ? input.focus : null;
        const wantedLift = picked === 'best' ? 1 : 0;
        lift = frame.still ? wantedLift : approach(lift, wantedLift, 7, frame.delta);
        if (Math.abs(lift - wantedLift) < 0.002) lift = wantedLift;
        pour();

        ink.emissiveIntensity = picked === 'payments' ? 0.22 : 0.04;
        (mint.material as MeshStandardMaterial).emissiveIntensity = picked === 'coins' ? 0.3 : 0.06;
        (paid.material as MeshStandardMaterial).emissiveIntensity = picked === 'fees' ? 0.5 : 0.1;

        const wantedRoom = page ? (input.room ?? 0) : 0;
        room = frame.still ? wantedRoom : approach(room, wantedRoom, 6, frame.delta);
        const swing = 0.42 + frame.turn + frame.pointer.x * 0.22 + (page ? 0 : Math.sin(frame.seconds * 0.15) * 0.1);
        const rise = 0.5 - frame.pointer.y * 0.08;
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
            disposeTree(scene);
            for (const mesh of [cubes, mint, paid]) mesh.dispose();
        },
    };
}
