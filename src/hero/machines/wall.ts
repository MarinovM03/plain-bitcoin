import {
    BoxGeometry,
    BufferAttribute,
    BufferGeometry,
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
import type { WallInput } from '../bus.ts';
import { disposeTree } from '../glow.ts';
import { castsAndCatches, KIT, lamp, lightRig, matte, plinth, setInstance } from '../kit.ts';
import { approach, type Frame, fitPoints, type Machine } from '../machine.ts';

/** 2,100 cubes of 10,000 bitcoin each: every bitcoin there will ever be. */
const COLUMNS = 15;
const ROWS = 14;
const LAYERS = 10;
const PER_LAYER = COLUMNS * ROWS;
const CUBES = PER_LAYER * LAYERS;
const CUBE = 0.3;
const PITCH = 0.34;
const EDGE_VERTICES = 24;

/** Where cube `index` stands: layers fill from the bottom, each layer from the back row to the front. */
function cubeAt(index: number, top: number, out: Vector3): Vector3 {
    const layer = Math.floor(index / PER_LAYER);
    const within = index % PER_LAYER;
    const row = Math.floor(within / COLUMNS);
    const column = within % COLUMNS;
    return out.set(
        (column - (COLUMNS - 1) / 2) * PITCH,
        top + layer * PITCH + CUBE / 2,
        (row - (ROWS - 1) / 2) * PITCH,
    );
}

/** The twelve edges of every cube in order, so the glass ones are one draw range from the first unmined cube. */
function edgeGeometry(top: number): BufferGeometry {
    const corners = [-1, 1];
    const at = new Vector3();
    const positions = new Float32Array(CUBES * EDGE_VERTICES * 3);
    let k = 0;
    const half = CUBE / 2;
    for (let i = 0; i < CUBES; i += 1) {
        cubeAt(i, top, at);
        for (const axis of [0, 1, 2]) {
            for (const a of corners) {
                for (const b of corners) {
                    for (const end of corners) {
                        const point = [0, 0, 0];
                        point[axis] = end * half;
                        point[(axis + 1) % 3] = a * half;
                        point[(axis + 2) % 3] = b * half;
                        positions.set([at.x + (point[0] ?? 0), at.y + (point[1] ?? 0), at.z + (point[2] ?? 0)], k);
                        k += 3;
                    }
                }
            }
        }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    return geometry;
}

/**
 * Every bitcoin there will ever be, as a stack of 2,100 cubes on a stand. Mined cubes are solid orange and fill it
 * from the bottom; glass cubes are still to come; the cube being mined now fills as blocks add their reward.
 */
export function createWall(first: WallInput, page: boolean): Machine<WallInput> {
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 80);
    lightRig(scene, 3.6, 2);

    const stand = plinth(COLUMNS * PITCH + 0.9, ROWS * PITCH + 0.9);
    const top = stand.top;
    scene.add(stand.group);

    const cube = new BoxGeometry(CUBE, CUBE, CUBE);
    const solid = castsAndCatches(new InstancedMesh(cube, matte(KIT.orange, 0.5, 0.15), CUBES));
    const glass = new InstancedMesh(
        cube,
        new MeshStandardMaterial({
            color: KIT.cool,
            transparent: true,
            opacity: 0.1,
            roughness: 0.15,
            depthWrite: false,
        }),
        CUBES,
    );
    const edges = new LineSegments(
        edgeGeometry(top),
        new LineBasicMaterial({ color: KIT.cool, transparent: true, opacity: 0.32 }),
    );
    const coreGeometry = new BoxGeometry(CUBE * 0.92, CUBE * 0.92, CUBE * 0.92);
    coreGeometry.translate(0, CUBE * 0.46, 0);
    const coreLamp = lamp(KIT.orange, 0.8);
    const core = new Mesh(coreGeometry, coreLamp);
    const shell = new Mesh(cube, new MeshBasicMaterial({ visible: false }));
    scene.add(solid, glass, edges, core, shell);
    solid.material.emissive.copy(KIT.orange);

    const anchors = { mined: new Vector3(), left: new Vector3(), now: new Vector3() };
    const parts = { mined: [solid], left: [glass], now: [shell, core] };

    const at = new Vector3();
    const nowAt = new Vector3();
    const outline = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    const close = Array.from({ length: 8 }, () => new Vector3());
    const wideAim = new Vector3(0, top + 0.9, 0);
    const aim = new Vector3();
    const direction = new Vector3();

    let input = first;
    let full = -1;
    let part = 0;
    let shownPart = 0;
    let held = 0;
    let room = 0;
    let spot = 0;

    function centroid(from: number, to: number, out: Vector3): Vector3 {
        out.set(0, 0, 0);
        const count = Math.max(1, to - from);
        for (let i = from; i < to; i += 1) out.add(cubeAt(i, top, at));
        return out.divideScalar(count);
    }

    function place(): void {
        const mined = Math.min(CUBES, Math.max(0, input.issued) * CUBES);
        const nextFull = Math.min(CUBES, Math.floor(mined));
        part = nextFull < CUBES ? mined - nextFull : 0;
        if (nextFull === full) return;
        full = nextFull;
        for (let i = 0; i < CUBES; i += 1) {
            cubeAt(i, top, at);
            setInstance(solid, i, at, i < full ? 1 : 0);
            setInstance(glass, i, at, i > full ? 1 : 0);
        }
        solid.instanceMatrix.needsUpdate = true;
        glass.instanceMatrix.needsUpdate = true;
        solid.computeBoundingSphere();
        glass.computeBoundingSphere();
        edges.geometry.setDrawRange(full * EDGE_VERTICES, (CUBES - full) * EDGE_VERTICES);
        const now = Math.min(full, CUBES - 1);
        cubeAt(now, top, nowAt);
        core.position.set(nowAt.x, nowAt.y - CUBE * 0.46, nowAt.z);
        shell.position.copy(nowAt);
        core.visible = full < CUBES;
        // Over the first cubes of the newest layer, as far as that layer goes from the cube being mined.
        const layerStart = Math.floor(Math.max(0, full - 1) / PER_LAYER) * PER_LAYER;
        const inLayer = full - layerStart;
        centroid(layerStart, layerStart + Math.max(1, Math.ceil(inLayer / 2)), anchors.mined);
        anchors.mined.y = top + Math.ceil(full / PER_LAYER) * PITCH;
        centroid(full + 1, CUBES, anchors.left);
        anchors.left.y = top + LAYERS * PITCH + 0.05;
        anchors.now.set(nowAt.x, nowAt.y + CUBE / 2 + 0.05, nowAt.z);
        outline[0]?.set((-COLUMNS * PITCH) / 2 - 0.45, 0, (-ROWS * PITCH) / 2 - 0.45);
        outline[1]?.set((COLUMNS * PITCH) / 2 + 0.45, 0, (-ROWS * PITCH) / 2 - 0.45);
        outline[2]?.set((-COLUMNS * PITCH) / 2 - 0.45, 0, (ROWS * PITCH) / 2 + 0.45);
        outline[3]?.set((COLUMNS * PITCH) / 2 + 0.45, 0, (ROWS * PITCH) / 2 + 0.45);
        outline[4]?.set(-1, top + LAYERS * PITCH + (page ? 0.9 : 0.2), 0);
        outline[5]?.set(1, top + LAYERS * PITCH + (page ? 0.9 : 0.2), 0);
        close.forEach((point, i) => {
            point.set(
                nowAt.x + (i & 1 ? 1 : -1) * PITCH * 3,
                nowAt.y + (i & 2 ? PITCH : -PITCH),
                nowAt.z + (i & 4 ? 1 : -1) * PITCH * 3,
            );
        });
    }
    place();

    function frame(frame: Frame): void {
        const delta = frame.delta;
        shownPart = frame.still ? part : approach(shownPart, part, 3, delta);
        core.scale.set(1, Math.max(0.02, shownPart), 1);
        const picked = page && input.focus === 'now';
        spot = frame.still ? (picked ? 1 : 0) : approach(spot, picked ? 1 : 0, 6, delta);
        coreLamp.emissiveIntensity = (frame.still ? 0.8 : 0.7 + Math.sin(frame.seconds * 3) * 0.35) + spot * 0.6;
        solid.material.emissiveIntensity = page && input.focus === 'mined' ? 0.25 : 0;
        glass.material.opacity = page && input.focus === 'left' ? 0.22 : 0.1;
        edges.material.opacity = page && input.focus === 'left' ? 0.7 : 0.32;

        const wanted = page ? Math.min(1, Math.max(0, input.zoom ?? 0)) : 0;
        held = frame.still ? wanted : approach(held, wanted, 6, delta);
        room = frame.still ? (input.room ?? 0) : approach(room, page ? (input.room ?? 0) : 0, 6, delta);
        const share = 1 - room;
        const swing = 0.62 + frame.turn + frame.pointer.x * 0.25 + (page ? 0 : Math.sin(frame.seconds * 0.15) * 0.12);
        // Coming in, the camera rises to look down on the cube, past the glass ones in front of it.
        const lift = 0.5 + held * 0.45 - frame.pointer.y * 0.08;
        direction.set(Math.sin(swing) * Math.cos(lift), Math.sin(lift), Math.cos(swing) * Math.cos(lift));
        camera.aspect = frame.aspect / share;
        camera.clearViewOffset();
        const far = fitPoints(camera, outline, wideAim, direction, 0.9);
        const near = fitPoints(camera, close, nowAt, direction, 0.9);
        aim.lerpVectors(wideAim, nowAt, held);
        // Each step of the zoom closes the same share of the distance, so the dive feels even throughout.
        const distance = far * (Math.min(far, near) / far) ** held;
        camera.position.copy(aim).addScaledVector(direction, distance);
        camera.lookAt(aim);
        if (room > 0.001) camera.setViewOffset(frame.aspect, share, 0, 0, frame.aspect, 1);
    }

    return {
        scene,
        camera,
        anchors,
        parts,
        set(next) {
            input = next;
            place();
        },
        frame,
        dispose() {
            disposeTree(scene);
        },
    };
}
