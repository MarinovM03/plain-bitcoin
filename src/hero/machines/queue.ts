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
import type { QueueInput } from '../bus.ts';
import { disposeTree } from '../glow.ts';
import { castsAndCatches, KIT, lamp, lightRig, matte, metal, plinth, setInstance } from '../kit.ts';
import { approach, type Frame, fitPoints, type Machine } from '../machine.ts';

/** Every cube is one sixty-fourth of a block's space; a crate holds one whole block. */
export const CUBES_PER_BLOCK = 64;
const SIDE = 4;
const CUBE = 0.13;
const PITCH = 0.16;
const LANE_LENGTH = 16;
const PER_LAYER = SIDE * LANE_LENGTH;
/** The third lane carries every projected block from the fourth on, piled up to this many layers. */
const DEEPEST = 6;
const LANE_Z = [0.82, 0, -0.82] as const;
const GATE_X = -0.3;
const CRATE_X = GATE_X + 0.62;
const CRATE_STEP = 0.85;
const MINED_SHOWN = 4;
const CRATE_INNER = SIDE * PITCH;
const SLIDE_SECONDS = 1.4;

const LANE_COLORS = [KIT.orange, KIT.orange.clone().lerp(KIT.warm, 0.55), KIT.cool.clone().multiplyScalar(0.8)];

function laneCubes(fills: readonly number[], lane: number): number {
    const share = lane < 2 ? (fills[lane + 1] ?? 0) : fills.slice(3).reduce((sum, fill) => sum + Math.min(1, fill), 0);
    return Math.min(lane < 2 ? PER_LAYER : PER_LAYER * DEEPEST, Math.round(share * CUBES_PER_BLOCK));
}

/** Where slot `index` of a lane sits: each layer fills from the gate end backwards. */
function laneSlot(lane: number, index: number, top: number, out: Vector3): Vector3 {
    const layer = Math.floor(index / PER_LAYER);
    const within = index % PER_LAYER;
    const column = Math.floor(within / SIDE);
    const row = within % SIDE;
    return out.set(
        GATE_X - 0.28 - column * PITCH,
        top + layer * PITCH + CUBE / 2,
        (LANE_Z[lane] ?? 0) + (row - (SIDE - 1) / 2) * PITCH,
    );
}

/** Where slot `index` of a crate sits, relative to the crate's centre on the stand. */
function crateSlot(index: number, out: Vector3): Vector3 {
    const layer = Math.floor(index / (SIDE * SIDE));
    const within = index % (SIDE * SIDE);
    return out.set(
        ((within % SIDE) - (SIDE - 1) / 2) * PITCH,
        0.04 + layer * PITCH + CUBE / 2,
        (Math.floor(within / SIDE) - (SIDE - 1) / 2) * PITCH,
    );
}

function crate(walls: MeshStandardMaterial, edges: LineBasicMaterial, lid: boolean): Group {
    const group = new Group();
    const size = CRATE_INNER + 0.06;
    const base = castsAndCatches(new Mesh(new BoxGeometry(size, 0.04, size), metal()));
    base.position.y = 0.02;
    const box = new BoxGeometry(size, CRATE_INNER + 0.04, size);
    box.translate(0, (CRATE_INNER + 0.04) / 2 + 0.02, 0);
    const glass = new Mesh(box, walls);
    const frame = new LineSegments(new EdgesGeometry(box), edges);
    group.add(base, glass, frame);
    if (lid) {
        const cap = castsAndCatches(new Mesh(new BoxGeometry(size, 0.03, size), metal()));
        cap.position.y = CRATE_INNER + 0.075;
        group.add(cap);
    }
    return group;
}

/**
 * The waiting line as a loading dock. Three lanes of cubes wait behind a gate, sorted by the fee they pay: the
 * front lane is the block after next, the back lane everything later. Past the gate the crate is the very next
 * block; to the right are the real blocks just mined, sealed. When a block is found the crates slide on.
 */
export function createQueue(first: QueueInput, page: boolean): Machine<QueueInput> {
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 80);
    lightRig(scene, 4, 2);

    const stand = plinth(7.8, 3.1);
    stand.group.position.x = 0.5;
    const top = stand.top;
    scene.add(stand.group);

    const cube = new BoxGeometry(CUBE, CUBE, CUBE);
    const laneMax = PER_LAYER * 2 + PER_LAYER * DEEPEST;
    const waiting = castsAndCatches(new InstancedMesh(cube, matte(new Color(1, 1, 1), 0.55, 0.1), laneMax));
    const loaded = castsAndCatches(
        new InstancedMesh(cube, matte(KIT.orange, 0.5, 0.15), CUBES_PER_BLOCK * (MINED_SHOWN + 1)),
    );
    for (let i = 0; i < laneMax; i += 1) {
        const lane = i < PER_LAYER ? 0 : i < PER_LAYER * 2 ? 1 : 2;
        waiting.setColorAt(i, LANE_COLORS[lane] ?? KIT.cool);
    }
    scene.add(waiting, loaded);

    const lanes = new Group();
    for (const z of LANE_Z) {
        const tray = castsAndCatches(
            new Mesh(new BoxGeometry(LANE_LENGTH * PITCH + 0.12, 0.03, CRATE_INNER + 0.1), matte(KIT.dark, 0.8)),
        );
        tray.position.set(GATE_X - 0.28 - ((LANE_LENGTH - 1) * PITCH) / 2, top + 0.005, z);
        lanes.add(tray);
    }
    const laneHit = new Mesh(
        new BoxGeometry(LANE_LENGTH * PITCH, PITCH * 2, 2.5),
        new MeshBasicMaterial({ visible: false }),
    );
    laneHit.position.set(GATE_X - 0.28 - ((LANE_LENGTH - 1) * PITCH) / 2, top + PITCH, 0);
    lanes.add(laneHit);
    scene.add(lanes);

    const gate = new Group();
    const postGeometry = new BoxGeometry(0.08, 1.15, 0.08);
    for (const z of [1.3, -1.3]) {
        const post = castsAndCatches(new Mesh(postGeometry, metal()));
        post.position.set(GATE_X, top + 0.575, z);
        gate.add(post);
    }
    const beam = castsAndCatches(new Mesh(new BoxGeometry(0.1, 0.08, 2.68), metal()));
    beam.position.set(GATE_X, top + 1.15, 0);
    const gateLight = lamp(KIT.orange, 1.2);
    const strip = new Mesh(new BoxGeometry(0.03, 0.025, 2.5), gateLight);
    strip.position.set(GATE_X, top + 1.1, 0);
    gate.add(beam, strip);
    scene.add(gate);

    const walls = new MeshStandardMaterial({
        color: KIT.cool,
        transparent: true,
        opacity: 0.08,
        roughness: 0.2,
        depthWrite: false,
    });
    const edgeColor = new LineBasicMaterial({ color: KIT.cool, transparent: true, opacity: 0.45 });
    const next = crate(walls, edgeColor, false);
    const nextHit = new Mesh(new BoxGeometry(CRATE_INNER + 0.1, CRATE_INNER + 0.1, CRATE_INNER + 0.1));
    nextHit.material = new MeshBasicMaterial({ visible: false });
    nextHit.position.y = CRATE_INNER / 2;
    next.add(nextHit);
    const minedCrates = Array.from({ length: MINED_SHOWN }, () => crate(walls, edgeColor, true));
    scene.add(next, ...minedCrates);

    const yours = new Mesh(new BoxGeometry(CUBE * 1.15, CUBE * 1.15, CUBE * 1.15), lamp(new Color(1, 1, 1), 1.1));
    yours.castShadow = true;
    scene.add(yours);

    const anchors = { next: new Vector3(), line: new Vector3(), mined: new Vector3(), yours: new Vector3() };
    const parts = {
        next: [next, gate],
        line: [lanes, waiting],
        mined: [...minedCrates],
        yours: [yours],
    };

    const at = new Vector3();
    const yoursAt = new Vector3();
    const target = new Vector3();
    const aim = new Vector3();
    const direction = new Vector3();
    const wideAim = new Vector3(0.5, top + 0.6, 0);
    const outline = [
        new Vector3(-3.45, top, 1.6),
        new Vector3(4.45, top, 1.6),
        new Vector3(-3.45, top, -1.6),
        new Vector3(4.45, top, -1.6),
        new Vector3(0.5, top + 1.3, 0),
    ];
    const close = Array.from({ length: 8 }, () => new Vector3());

    let input = first;
    let height = first.height;
    let slide = 0;
    let held = 0;
    let room = 0;
    let shownMined: readonly number[] = first.mined;

    function crateX(slot: number): number {
        return CRATE_X + slot * CRATE_STEP - (slot > 0 ? slide * CRATE_STEP : 0);
    }

    function load(): void {
        let w = 0;
        for (let lane = 0; lane < 3; lane += 1) {
            const count = laneCubes(input.fills, lane);
            const start = lane === 0 ? 0 : lane === 1 ? PER_LAYER : PER_LAYER * 2;
            const slots = lane < 2 ? PER_LAYER : PER_LAYER * DEEPEST;
            for (let i = 0; i < slots; i += 1) {
                laneSlot(lane, i, top, at);
                setInstance(waiting, start + i, at, i < count ? 1 : 0);
            }
            w += count;
        }
        waiting.instanceMatrix.needsUpdate = true;
        waiting.computeBoundingSphere();
        anchors.line.set(GATE_X - 1.5, top + Math.max(1, Math.ceil(w / PER_LAYER / 3)) * PITCH + 0.05, 0);
    }

    function pack(): void {
        const fills = [input.fills[0] ?? 0, ...shownMined.slice(0, MINED_SHOWN)];
        let k = 0;
        fills.forEach((fill, slot) => {
            const count = Math.round(Math.min(1, Math.max(0, fill)) * CUBES_PER_BLOCK);
            const x = crateX(slot);
            for (let i = 0; i < CUBES_PER_BLOCK; i += 1) {
                crateSlot(i, at);
                at.x += x;
                at.y += top;
                setInstance(loaded, k, at, i < count ? (slot === 0 ? 1 - slide : 1) : 0);
                k += 1;
            }
        });
        for (; k < loaded.count; k += 1) setInstance(loaded, k, at.set(0, -9, 0), 0);
        loaded.instanceMatrix.needsUpdate = true;
        loaded.computeBoundingSphere();
        next.position.set(crateX(0), top, 0);
        next.scale.setScalar(Math.max(0.001, 1 - slide));
        minedCrates.forEach((group, i) => {
            group.position.set(crateX(i + 1), top, 0);
            group.visible = i < shownMined.length;
        });
        anchors.next.set(crateX(0), top + CRATE_INNER + 0.15, 0);
        anchors.mined.set(crateX(1) + CRATE_STEP, top + CRATE_INNER + 0.15, 0);
    }

    function placeYours(): void {
        yours.visible =
            input.rate !== null && !(input.confirmed && (input.confirmedDepth ?? MINED_SHOWN) >= MINED_SHOWN);
        if (!yours.visible) return;
        if (input.confirmed) {
            const depth = input.confirmedDepth ?? 0;
            yoursAt.set(crateX(depth + 1), top + CRATE_INNER + 0.18, 0);
        } else if (input.slab === 1) {
            yoursAt.set(crateX(0), top + CRATE_INNER + 0.12, 0);
        } else if (input.slab === 2 || input.slab === 3) {
            const lane = input.slab - 2;
            const count = laneCubes(input.fills, lane);
            laneSlot(lane, Math.min(count, PER_LAYER - 1), top, yoursAt);
            yoursAt.y = top + (count > 0 ? PITCH : 0) + CUBE / 2 + 0.02;
            yoursAt.x = GATE_X - 0.28;
        } else {
            const count = laneCubes(input.fills, 2);
            const layers = Math.max(1, Math.ceil(count / PER_LAYER));
            const behind = input.slab === null;
            yoursAt.set(
                behind ? GATE_X - 0.28 - (LANE_LENGTH - 1) * PITCH : GATE_X - 0.28,
                top + (behind ? layers : Math.min(layers, (input.slab ?? 4) - 3)) * PITCH + CUBE / 2 + 0.02,
                LANE_Z[2],
            );
        }
        yours.position.copy(yoursAt);
        anchors.yours.set(yoursAt.x, yoursAt.y + CUBE, yoursAt.z);
    }

    function place(): void {
        load();
        pack();
        placeYours();
    }
    place();

    function frame(frame: Frame): void {
        const delta = frame.delta;
        if (slide > 0) {
            slide = frame.still ? 0 : Math.max(0, slide - delta / SLIDE_SECONDS);
            pack();
            placeYours();
        }
        const pulse = frame.still ? 0 : Math.sin(frame.seconds * 2.4);
        gateLight.emissiveIntensity = 1.1 + pulse * 0.25;
        (yours.material as MeshStandardMaterial).emissiveIntensity =
            1 + (page && input.focus === 'yours' ? 0.6 : 0) + pulse * 0.2;
        walls.opacity = page && input.focus === 'next' ? 0.16 : 0.08;
        edgeColor.opacity = page && (input.focus === 'next' || input.focus === 'mined') ? 0.85 : 0.45;
        (waiting.material as MeshStandardMaterial).emissiveIntensity = page && input.focus === 'line' ? 0.18 : 0;

        const wanted = page ? Math.min(1, Math.max(0, input.zoom ?? 0)) : 0;
        held = frame.still ? wanted : approach(held, wanted, 6, delta);
        const wantedRoom = page ? (input.room ?? 0) : 0;
        room = frame.still ? wantedRoom : approach(room, wantedRoom, 6, delta);
        const share = 1 - room;
        const swing = 0.32 + frame.turn + frame.pointer.x * 0.25 + (page ? 0 : Math.sin(frame.seconds * 0.15) * 0.1);
        const lift = 0.62 + held * 0.3 - frame.pointer.y * 0.08;
        direction.set(Math.sin(swing) * Math.cos(lift), Math.sin(lift), Math.cos(swing) * Math.cos(lift));
        target.copy(yours.visible ? yoursAt : anchors.next);
        close.forEach((point, i) => {
            point.set(
                target.x + (i & 1 ? 1.2 : -1.2),
                target.y + (i & 2 ? 0.5 : -0.6),
                target.z + (i & 4 ? 0.8 : -0.8),
            );
        });
        camera.aspect = frame.aspect / share;
        camera.clearViewOffset();
        const far = fitPoints(camera, outline, wideAim, direction, 0.92);
        const near = fitPoints(camera, close, target, direction, 0.92);
        aim.lerpVectors(wideAim, target, held);
        // Each step of the zoom closes the same share of the distance, so the dive feels even throughout.
        const distance = far * (Math.min(far, near) / far) ** held;
        camera.position.copy(aim).addScaledVector(direction, distance);
        camera.lookAt(aim);
        if (room > 0.001) camera.setViewOffset(frame.aspect, share, 0, 0, frame.aspect, 1);
    }

    (waiting.material as MeshStandardMaterial).emissive.copy(KIT.orange);

    return {
        scene,
        camera,
        anchors,
        parts,
        set(nextInput) {
            if (nextInput.height > height && height > 0) slide = 1;
            shownMined = nextInput.mined;
            height = nextInput.height;
            input = nextInput;
            place();
        },
        frame,
        dispose() {
            disposeTree(scene);
        },
    };
}
