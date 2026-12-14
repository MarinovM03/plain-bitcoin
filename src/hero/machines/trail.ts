import {
    BoxGeometry,
    CapsuleGeometry,
    Color,
    ConeGeometry,
    CylinderGeometry,
    Group,
    InstancedMesh,
    MathUtils,
    Mesh,
    MeshBasicMaterial,
    type Object3D,
    PerspectiveCamera,
    RingGeometry,
    Scene,
    SphereGeometry,
    TorusGeometry,
    Vector3,
} from 'three';
import type { TrailInput } from '../bus.ts';
import { disposeTree } from '../glow.ts';
import { castsAndCatches, KIT, lamp, lightRig, matte, plinth } from '../kit.ts';
import { type Frame, frameOutline, type Machine } from '../machine.ts';

/** One row of road per era; the three eras run 16, 16 and some 18 years, so equal rows keep time nearly even. */
const ROW_LENGTH = 6.4;
const ROW_GAP = 1.4;
const ROAD_WIDTH = 0.5;
/** Stops take turns either side of the road, so the busy last years stay apart. */
const LANE = 0.36;
const MOST_STOPS = 96;
const POST = 0.3;
const BIG_POST = 0.55;
/** How far the camera leans toward the open step on a page; the whole road always stays in view. */
const LEAN = 0.25;
/** Each era's stretch of road is a shade lighter than the one before. */
const ERA_SHADES = [1.2, 1.75, 2.4];
const HALF_X = ROW_LENGTH / 2 + ROW_GAP / 2 + ROAD_WIDTH / 2 + 0.25;
const HALF_Z = ROW_GAP + ROAD_WIDTH / 2 + 0.55;

/**
 * The road from 1976 to today as a lit landscape folded into a row per era: the ideas at the back, the attempts in
 * the middle and Bitcoin in front, joined by bends. A post stands for every step, taller for the big ones, with a
 * monument where the first block was found and you standing on your date. A tap on a post opens that step.
 */
export function createTrail(first: TrailInput, page: boolean): Machine<TrailInput> {
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 80);
    lightRig(scene, 5, 2);
    const stand = plinth(HALF_X * 2 + 0.3, HALF_Z * 2);
    const top = stand.top;
    scene.add(stand.group);

    const unit = new BoxGeometry(1, 1, 1);
    const shades = ERA_SHADES.map((shade) => matte(KIT.metal.clone().multiplyScalar(shade), 0.65, 0.2));
    const rows = shades.map((shade) => {
        const road = castsAndCatches(new Mesh(unit, shade));
        road.scale.set(ROW_LENGTH, 0.04, ROAD_WIDTH);
        const edge = new Mesh(unit, lamp(KIT.warm, 0.45));
        edge.scale.set(ROW_LENGTH, 0.02, 0.02);
        scene.add(road, edge);
        return { road, edge };
    });
    const bend = new RingGeometry(
        ROW_GAP / 2 - ROAD_WIDTH / 2,
        ROW_GAP / 2 + ROAD_WIDTH / 2,
        40,
        1,
        -Math.PI / 2,
        Math.PI,
    );
    const bends = shades.slice(0, -1).map((shade) => {
        const mesh = new Mesh(bend, shade);
        mesh.receiveShadow = true;
        scene.add(mesh);
        return mesh;
    });
    const finish = new Mesh(unit, lamp(KIT.orange, 1.6));
    finish.scale.set(0.05, 0.03, ROAD_WIDTH + 0.2);
    scene.add(finish);

    const steel = matte(KIT.metal.clone().multiplyScalar(2), 0.45, 0.3);
    const posts = castsAndCatches(new InstancedMesh(new CylinderGeometry(0.022, 0.03, 1, 10), steel, MOST_STOPS));
    const bulbs = new InstancedMesh(new SphereGeometry(0.055, 14, 10), new MeshBasicMaterial(), MOST_STOPS);
    posts.frustumCulled = false;
    bulbs.frustumCulled = false;
    scene.add(posts, bulbs);
    const hidden = new MeshBasicMaterial({ visible: false });
    /** Wider than a post and across both lanes, so a finger finds a step on a phone. */
    const hitShape = new BoxGeometry(0.26, BIG_POST + 0.15, 0.5);
    const hits = Array.from({ length: MOST_STOPS }, () => {
        const hit = new Mesh(hitShape, hidden);
        hit.visible = false;
        scene.add(hit);
        return hit;
    });

    const monument = new Group();
    const pedestal = new Mesh(new BoxGeometry(0.48, 0.1, 0.48), steel);
    pedestal.position.y = 0.05;
    const pillar = new Mesh(new BoxGeometry(0.3, 0.85, 0.3), matte(KIT.metal.clone().multiplyScalar(2.6), 0.4, 0.3));
    pillar.position.y = 0.52;
    const band = new Mesh(new BoxGeometry(0.32, 0.05, 0.32), lamp(KIT.orange, 1.8));
    band.position.y = 0.8;
    const cap = new Mesh(new BoxGeometry(0.36, 0.06, 0.36), steel);
    cap.position.y = 0.97;
    monument.add(pedestal, pillar, band, cap);
    castsAndCatches(monument);
    scene.add(monument);

    const you = new Group();
    const figure = matte(KIT.warm, 0.6, 0.05);
    figure.emissive.copy(KIT.warm);
    figure.emissiveIntensity = 0.15;
    const torso = new Mesh(new CapsuleGeometry(0.07, 0.2, 6, 12), figure);
    torso.position.y = 0.2;
    const head = new Mesh(new SphereGeometry(0.065, 16, 12), figure);
    head.position.y = 0.43;
    const ring = new Mesh(new TorusGeometry(0.16, 0.014, 6, 40), lamp(KIT.orange, 1.6));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.012;
    you.add(castsAndCatches(torso), castsAndCatches(head), ring);
    scene.add(you);

    const marker = new Mesh(new ConeGeometry(0.07, 0.16, 16), lamp(KIT.orange, 2));
    marker.rotation.z = Math.PI;
    scene.add(marker);

    const parts: Record<string, Object3D[]> = {};
    hits.forEach((hit, i) => {
        parts[`step-${i}`] = [hit];
    });

    let input = first;
    const focus = new Vector3();
    const wanted = new Vector3();
    const lit = new Color();
    const rest = new Color(KIT.warm).multiplyScalar(0.55);
    const loud = new Color(KIT.warm);
    const spot = new Vector3();

    function rowZ(row: number): number {
        return (row - (rows.length - 1) / 2) * ROW_GAP;
    }

    /** Where a moment sits on the folded road: along its era's row, every other row running back the other way. */
    function along(fraction: number, out: Vector3): Vector3 {
        const starts = input.eras.length > 0 ? input.eras : [0];
        const at = MathUtils.clamp(fraction, 0, 1);
        let row = 0;
        starts.forEach((start, i) => {
            if (at >= start && i < rows.length) row = i;
        });
        const from = starts[row] ?? 0;
        const to = starts[row + 1] ?? 1;
        const share = to > from ? MathUtils.clamp((at - from) / (to - from), 0, 1) : 0;
        const x = (row % 2 === 0 ? share - 0.5 : 0.5 - share) * ROW_LENGTH;
        return out.set(x, top, rowZ(row));
    }

    const laneOf = (i: number) => (i % 2 === 0 ? -LANE : LANE);

    const shape = new Group();
    function place(at: Vector3, size: number, height: number) {
        shape.position.copy(at);
        shape.scale.set(size, height * size, size);
        shape.updateMatrix();
        return shape.matrix;
    }

    function set(next: TrailInput): void {
        input = next;
        const big = new Set(next.big);
        const count = Math.min(MOST_STOPS, next.stops.length);
        hits.forEach((hit, i) => {
            hit.visible = i < count;
            if (i >= count) return;
            const height = big.has(i) ? BIG_POST : POST;
            along(next.stops[i] ?? 0, spot);
            spot.z += laneOf(i);
            hit.position.set(spot.x, top + (BIG_POST + 0.15) / 2, spot.z);
            spot.y = top + height / 2;
            posts.setMatrixAt(i, place(spot, 1, height));
            spot.y = top + height + 0.04;
            bulbs.setMatrixAt(i, place(spot, big.has(i) ? 1.35 : 1, 1));
        });
        posts.count = count;
        bulbs.count = count;
        posts.instanceMatrix.needsUpdate = true;
        bulbs.instanceMatrix.needsUpdate = true;
        paint();

        rows.forEach(({ road, edge }, row) => {
            road.position.set(0, top + 0.02, rowZ(row));
            edge.position.set(0, top + 0.03, rowZ(row) + ROAD_WIDTH / 2 + 0.02);
        });
        bends.forEach((mesh, row) => {
            const right = row % 2 === 0;
            mesh.position.set(right ? ROW_LENGTH / 2 : -ROW_LENGTH / 2, top + 0.021, rowZ(row) + ROW_GAP / 2);
            mesh.rotation.set(-Math.PI / 2, 0, right ? 0 : Math.PI);
        });
        const last = rows.length - 1;
        finish.position.set(last % 2 === 0 ? ROW_LENGTH / 2 : -ROW_LENGTH / 2, top + 0.04, rowZ(last));

        along(next.genesis, monument.position);
        monument.position.z -= ROW_GAP / 2;
        const firstBlock = next.stops.findIndex((stop) => Math.abs(stop - next.genesis) < 1e-9);
        if (firstBlock >= 0) parts[`step-${firstBlock}`] = [hits[firstBlock] as Mesh, monument];
        you.visible = next.you !== null;
        if (next.you !== null) along(next.you, you.position).y += 0.04;
    }

    function paint(): void {
        const big = new Set(input.big);
        for (let i = 0; i < bulbs.count; i += 1) {
            if (i === input.selected) lit.copy(KIT.orange).multiplyScalar(1.4);
            else lit.copy(big.has(i) ? loud : rest);
            bulbs.setColorAt(i, lit);
        }
        if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
    }
    set(first);

    const aim = new Vector3();
    const direction = new Vector3();
    const outline = [-1, 1].flatMap((x) =>
        [-1, 1].flatMap((z) => [new Vector3(x * HALF_X, 0, z * HALF_Z), new Vector3(x * HALF_X, 1.2, z * HALF_Z)]),
    );

    function frame(frame: Frame): void {
        const selected = input.selected === null ? undefined : input.stops[input.selected];
        const open = page && selected !== undefined && input.selected !== null;
        if (open) along(selected, wanted).multiplyScalar(LEAN);
        else wanted.set(0, 0, 0);
        if (frame.still) focus.copy(wanted);
        else focus.lerp(wanted, 1 - Math.exp(-3 * frame.delta));

        marker.visible = open;
        if (open && input.selected !== null) {
            const tall = input.big.includes(input.selected) ? BIG_POST : POST;
            const bob = frame.still ? 0 : Math.sin(frame.seconds * 2.2) * 0.03;
            along(selected, marker.position);
            marker.position.y = top + tall + 0.3 + bob;
            marker.position.z += laneOf(input.selected);
        }
        if (you.visible) you.rotation.y = frame.still ? 0.4 : Math.sin(frame.seconds * 0.5) * 0.4;

        aim.set(focus.x, top + 0.3, focus.z);
        const swing = 0.22 + frame.turn + frame.pointer.x * 0.2 + (page ? 0 : Math.sin(frame.seconds * 0.12) * 0.08);
        const rise = MathUtils.clamp(0.98 - frame.pointer.y * 0.1, 0.3, 1.3);
        direction.set(Math.sin(swing) * Math.cos(rise), Math.sin(rise), Math.cos(swing) * Math.cos(rise));
        frameOutline(camera, frame.aspect, 0, outline, aim, direction, 0.94);
    }

    return {
        scene,
        camera,
        parts,
        set,
        frame,
        dispose() {
            disposeTree(scene);
            posts.dispose();
            bulbs.dispose();
        },
    };
}
