import {
    BoxGeometry,
    Group,
    InstancedMesh,
    MathUtils,
    Mesh,
    MeshBasicMaterial,
    Object3D,
    PerspectiveCamera,
    Scene,
    Vector3,
} from 'three';
import type { ShelfInput } from '../bus.ts';
import { disposeTree } from '../glow.ts';
import { castsAndCatches, KIT, lamp, lightRig, matte, plinth, setInstance } from '../kit.ts';
import { approach, type Frame, frameOutline, type Machine } from '../machine.ts';

const BOXES = 100;
const PER_SHELF = 20;
const SHELVES = BOXES / PER_SHELF;
const PITCH = 0.2;
const BOX = new Vector3(0.16, 0.22, 0.24);
const LEVEL = 0.36;
const BOARD = 0.035;
const WIDTH = PER_SHELF * PITCH + 0.2;
const DEPTH = 0.42;
const HEIGHT = SHELVES * LEVEL + 0.12;

/**
 * A shop shelf of 100 boxes: what the cash bought in its year. Today the same cash buys only the boxes still
 * standing, in the colour of money; the faint ones, from the top shelf down, are what prices took away.
 */
export function createShelf(first: ShelfInput, page: boolean): Machine<ShelfInput> {
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 60);
    lightRig(scene, 3, 2);
    const stand = plinth(WIDTH + 0.7, DEPTH + 0.9);
    const top = stand.top;
    scene.add(stand.group);

    const frameSteel = matte(KIT.metal.clone().multiplyScalar(1.5), 0.5, 0.3);
    const unit = new BoxGeometry(1, 1, 1);
    const rack = new Group();
    const back = new Mesh(unit, matte(KIT.metal.clone().multiplyScalar(0.9), 0.7, 0.2));
    back.scale.set(WIDTH, HEIGHT, 0.04);
    back.position.set(0, HEIGHT / 2, -DEPTH / 2);
    rack.add(back);
    for (const side of [-1, 1]) {
        const upright = new Mesh(unit, frameSteel);
        upright.scale.set(0.06, HEIGHT, DEPTH);
        upright.position.set((side * (WIDTH + 0.06)) / 2, HEIGHT / 2, 0);
        rack.add(upright);
    }
    const edges = lamp(KIT.cool, 0.35);
    for (let shelf = 0; shelf <= SHELVES; shelf += 1) {
        const board = new Mesh(unit, frameSteel);
        board.scale.set(WIDTH, BOARD, DEPTH);
        board.position.set(0, shelf * LEVEL + BOARD / 2, 0);
        rack.add(board);
        if (shelf === SHELVES) continue;
        const edge = new Mesh(unit, edges);
        edge.scale.set(WIDTH, 0.014, 0.014);
        edge.position.set(0, shelf * LEVEL + BOARD - 0.004, DEPTH / 2 + 0.008);
        rack.add(edge);
    }
    rack.position.y = top;
    scene.add(castsAndCatches(rack));

    const goods = matte(KIT.cool.clone().multiplyScalar(0.8), 0.55, 0.05);
    goods.emissive.copy(KIT.cool);
    goods.emissiveIntensity = 0.12;
    const boxes = castsAndCatches(new InstancedMesh(new BoxGeometry(BOX.x, BOX.y, BOX.z), goods, BOXES));
    const gap = new MeshBasicMaterial({ color: KIT.cool, transparent: true, opacity: 0.1, depthWrite: false });
    const gaps = new InstancedMesh(new BoxGeometry(BOX.x, BOX.y, BOX.z), gap, BOXES);
    boxes.frustumCulled = false;
    gaps.frustumCulled = false;
    scene.add(boxes, gaps);

    const spots = Array.from({ length: BOXES }, (_, i) => {
        const shelf = Math.floor(i / PER_SHELF);
        const column = i % PER_SHELF;
        return new Vector3((column - (PER_SHELF - 1) / 2) * PITCH, top + shelf * LEVEL + BOARD, 0.02);
    });
    const shown = new Float32Array(BOXES).fill(1);
    const spot = new Vector3();
    const place = new Object3D();

    const anchors = {
        start: new Vector3(-WIDTH / 2, top + HEIGHT + 0.05, 0),
        now: new Vector3(),
        lost: new Vector3(),
    };
    const parts = { start: [rack], now: [boxes], lost: [gaps] };

    let input = first;
    let room = 0;
    /** Boxes kept, counted from the bottom shelf; the rest empty from the top shelf down, right to left. */
    const keptCount = () => Math.round(MathUtils.clamp(input.kept, 0, 1) * BOXES);

    function set(next: ShelfInput): void {
        input = next;
    }

    const aim = new Vector3(0, top + HEIGHT * 0.45, 0);
    const direction = new Vector3();
    const outline = [-1, 1].flatMap((x) => [
        new Vector3((x * (WIDTH + 0.7)) / 2, 0, (DEPTH + 0.9) / 2),
        new Vector3((x * (WIDTH + 0.7)) / 2, 0, -(DEPTH + 0.9) / 2),
        new Vector3((x * WIDTH) / 2, top + HEIGHT, -DEPTH / 2),
    ]);

    function frame(frame: Frame): void {
        const kept = keptCount();
        anchors.now.set(0, 0, 0);
        anchors.lost.set(0, 0, 0);
        let lostTop = 0;
        for (let i = 0; i < BOXES; i += 1) {
            const stays = i < kept;
            const target = stays ? 1 : 0;
            shown[i] = frame.still ? target : approach(shown[i] ?? 1, target, 3 + (i % PER_SHELF) * 0.2, frame.delta);
            const size = shown[i] ?? 0;
            const at = spots[i] as Vector3;
            place.position.copy(at);
            place.position.y += (BOX.y * size) / 2 + (1 - size) * 0.2;
            place.scale.set(size, Math.max(size, 0.0001), size);
            place.updateMatrix();
            boxes.setMatrixAt(i, place.matrix);
            spot.copy(at);
            spot.y += BOX.y / 2;
            setInstance(gaps, i, spot, stays ? 0 : 1);
            if (stays) anchors.now.add(at);
            else {
                anchors.lost.add(at);
                lostTop = Math.max(lostTop, at.y);
            }
        }
        boxes.instanceMatrix.needsUpdate = true;
        gaps.instanceMatrix.needsUpdate = true;
        if (kept > 0) anchors.now.divideScalar(kept).setY(top + Math.ceil(kept / PER_SHELF) * LEVEL * 0.5);
        if (kept < BOXES) anchors.lost.divideScalar(BOXES - kept).setY(lostTop + BOX.y * 0.8);

        const picked = page ? input.focus : null;
        goods.emissiveIntensity = picked === 'now' ? 0.45 : 0.12;
        gap.opacity = picked === 'lost' ? 0.3 : 0.1;
        edges.emissiveIntensity = picked === 'start' ? 1.2 : 0.35;

        const wantedRoom = page ? (input.room ?? 0) : 0;
        room = frame.still ? wantedRoom : approach(room, wantedRoom, 6, frame.delta);
        const swing = -0.28 + frame.turn + frame.pointer.x * 0.2 + (page ? 0 : Math.sin(frame.seconds * 0.15) * 0.1);
        const rise = MathUtils.clamp(0.3 - frame.pointer.y * 0.08, 0.1, 0.9);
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
            boxes.dispose();
            gaps.dispose();
        },
    };
}
