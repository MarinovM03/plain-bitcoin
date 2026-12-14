import {
    BoxGeometry,
    CylinderGeometry,
    Group,
    MathUtils,
    Mesh,
    PerspectiveCamera,
    Scene,
    TorusGeometry,
    Vector3,
} from 'three';
import { GRID_DOTS, satsScale } from '../../util/sats-scale.ts';
import type { SafeInput } from '../bus.ts';
import { coinPool, layCoin, showCoins } from '../coins.ts';
import { disposeTree } from '../glow.ts';
import { castsAndCatches, KIT, lamp, lightRig, matte, plinth } from '../kit.ts';
import { approach, type Frame, frameOutline, type Machine } from '../machine.ts';

/** The Sats converter's coins and towers, on two shelves so the safe stands upright. */
const COIN = 0.2;
const THICK = 0.06;
const SPACING = 0.44;
const ACROSS = 5;
const SHELF_TOWERS = ACROSS * ACROSS;
const TALL = GRID_DOTS / (SHELF_TOWERS * 2);
const WALL = 0.12;
const INNER = ACROSS * SPACING + 0.16;
const SHELF_HIGH = TALL * THICK + 0.24;
const WIDTH = INNER + WALL * 2;
const HEIGHT = SHELF_HIGH * 2 + WALL * 2 + 0.1;
const DEPTH = INNER + WALL;
const DOOR = 0.2;
/** Coins still in the air above the one landing. */
const FALLING = 12;

/** Where each coin lies: the bottom shelf first, its front row first, from the middle out, a tower at a time. */
function coinSpots(): Vector3[] {
    const across = Array.from({ length: ACROSS }, (_, i) => i - (ACROSS - 1) / 2).sort(
        (a, b) => Math.abs(a) - Math.abs(b),
    );
    return Array.from({ length: GRID_DOTS }, (_, index) => {
        const tower = Math.floor(index / TALL);
        const shelf = Math.floor(tower / SHELF_TOWERS);
        const onShelf = tower % SHELF_TOWERS;
        return new Vector3(
            (across[onShelf % ACROSS] ?? 0) * SPACING,
            WALL + shelf * SHELF_HIGH + (index % TALL) * THICK,
            WALL / 2 + ((ACROSS - 1) / 2 - Math.floor(onShelf / ACROSS)) * SPACING,
        );
    });
}

/**
 * A stack as coins in an open safe, each coin worth the same as on the Sats converter, so the two read alike. Its
 * door swings wide; the strip on its inside is what the coins are worth in money.
 */
export function createSafe(first: SafeInput, page: boolean): Machine<SafeInput> {
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 60);
    lightRig(scene, 3.2, 2);
    const stand = plinth(WIDTH + 2, DEPTH + 1.4);
    const top = stand.top;
    scene.add(stand.group);

    const steel = matte(KIT.metal.clone().multiplyScalar(1.6), 0.45, 0.35);
    const inside = matte(KIT.metal.clone().multiplyScalar(0.85), 0.7, 0.2);
    const unit = new BoxGeometry(1, 1, 1);
    const body = new Group();
    const panel = (material: typeof steel, w: number, h: number, d: number, x: number, y: number, z: number) => {
        const mesh = new Mesh(unit, material);
        mesh.scale.set(w, h, d);
        mesh.position.set(x, y, z);
        body.add(mesh);
        return mesh;
    };
    panel(steel, WIDTH, WALL, DEPTH, 0, WALL / 2, 0);
    panel(steel, WIDTH, WALL, DEPTH, 0, HEIGHT - WALL / 2, 0);
    panel(steel, WALL, HEIGHT, DEPTH, -WIDTH / 2 + WALL / 2, HEIGHT / 2, 0);
    panel(steel, WALL, HEIGHT, DEPTH, WIDTH / 2 - WALL / 2, HEIGHT / 2, 0);
    panel(inside, WIDTH - WALL * 2, HEIGHT - WALL * 2, WALL, 0, HEIGHT / 2, -DEPTH / 2 + WALL / 2);
    panel(inside, INNER, 0.05, DEPTH - WALL, 0, WALL + SHELF_HIGH - 0.025, WALL / 2);
    const shelfLamp = lamp(KIT.warm, 0.5);
    panel(shelfLamp, INNER, 0.02, 0.02, 0, HEIGHT - WALL - 0.02, DEPTH / 2 - 0.12);
    body.position.y = top;
    scene.add(castsAndCatches(body));

    const door = new Group();
    const slab = new Mesh(unit, steel);
    slab.scale.set(WIDTH, HEIGHT, DOOR);
    slab.position.set(-WIDTH / 2, HEIGHT / 2, DOOR / 2);
    const dial = new Mesh(new CylinderGeometry(0.26, 0.26, 0.08, 40), steel);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(-WIDTH / 2, HEIGHT * 0.55, DOOR + 0.04);
    const value = lamp(KIT.cool, 0.6);
    const strip = new Mesh(unit, value);
    strip.scale.set(WIDTH * 0.62, 0.16, 0.02);
    strip.position.set(-WIDTH / 2, HEIGHT * 0.62, -0.01);
    const lining = new Mesh(unit, inside);
    lining.scale.set(WIDTH * 0.8, HEIGHT * 0.84, 0.03);
    lining.position.set(-WIDTH / 2, HEIGHT / 2, -0.005);
    const ring = new Mesh(new TorusGeometry(0.3, 0.015, 6, 48), lamp(KIT.warm, 0.6));
    ring.position.set(-WIDTH / 2, HEIGHT * 0.55, DOOR + 0.02);
    door.add(slab, lining, dial, strip, ring);
    door.position.set(WIDTH / 2, top, DEPTH / 2);
    door.rotation.y = 1.95;
    scene.add(castsAndCatches(door));

    const coins = coinPool(GRID_DOTS, COIN, THICK, KIT.orange);
    scene.add(coins);
    const spots = coinSpots();

    const anchors = {
        coins: new Vector3(0, top + WALL + 0.4, DEPTH / 2),
        value: new Vector3(),
    };
    const parts = { coins: [coins], value: [door] };

    let input = first;
    let target = 0;
    let landed = 0;
    let room = 0;
    let drawn = '';

    function set(next: SafeInput): void {
        input = next;
        const scale = satsScale(Math.max(0, Math.round(next.sats)));
        target = scale.filled + scale.partial;
    }
    set(first);

    function placeCoins(): void {
        const key = `${landed}|${target}`;
        if (key === drawn) return;
        drawn = key;
        const showing = Math.min(GRID_DOTS, landed < target ? Math.min(target, landed + FALLING) : landed);
        const count = Math.ceil(showing - 1e-9);
        for (let index = 0; index < count; index += 1) {
            const spot = spots[index];
            if (!spot) continue;
            const drop = Math.max(0, (index - landed) / FALLING) ** 2 * 0.8;
            layCoin(coins, index, spot.x, top + spot.y + drop, spot.z, THICK, showing - index);
        }
        showCoins(coins, count);
        const last = spots[Math.max(0, Math.min(count, GRID_DOTS) - 1)];
        anchors.coins.set(0, top + (last ? last.y : WALL) + 0.25, DEPTH / 2 - 0.3);
    }

    const aim = new Vector3(0.3, top + HEIGHT * 0.45, 0.2);
    const direction = new Vector3();
    const reach = WIDTH + DOOR;
    const outline = [
        new Vector3(-WIDTH / 2 - 0.3, 0, -DEPTH / 2),
        new Vector3(-WIDTH / 2 - 0.3, top + HEIGHT, DEPTH / 2),
        new Vector3(WIDTH / 2 + reach * 0.4, top + HEIGHT, DEPTH / 2 + reach * 0.9),
        new Vector3(WIDTH / 2 + reach * 0.4, 0, DEPTH / 2 + reach * 0.9),
        new Vector3(-WIDTH / 2, 0, DEPTH / 2 + 0.6),
    ];

    function frame(frame: Frame): void {
        if (frame.still) landed = target;
        else if (landed > target) landed = target;
        else landed = Math.min(target, landed + Math.max(30, (target - landed) * 2.5) * frame.delta);
        placeCoins();

        door.localToWorld(anchors.value.set(-WIDTH / 2, HEIGHT * 0.62 + 0.12, -0.05));
        const picked = page ? input.focus : null;
        value.emissiveIntensity = input.sats > 0 ? (picked === 'value' ? 2 : 1.1) : 0.2;
        (coins.material as typeof steel).emissiveIntensity = picked === 'coins' ? 0.35 : 0.12;
        shelfLamp.emissiveIntensity = input.sats > 0 ? 0.9 : 0.3;

        const wantedRoom = page ? (input.room ?? 0) : 0;
        room = frame.still ? wantedRoom : approach(room, wantedRoom, 6, frame.delta);
        const swing = -0.4 + frame.turn + frame.pointer.x * 0.2 + (page ? 0 : Math.sin(frame.seconds * 0.15) * 0.1);
        const rise = MathUtils.clamp(0.28 - frame.pointer.y * 0.08, 0.08, 0.9);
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
            disposeTree(scene);
            coins.dispose();
        },
    };
}
