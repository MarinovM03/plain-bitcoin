import {
    BoxGeometry,
    type BufferGeometry,
    CylinderGeometry,
    EdgesGeometry,
    ExtrudeGeometry,
    Group,
    LineBasicMaterial,
    LineSegments,
    MathUtils,
    Mesh,
    MeshStandardMaterial,
    type Object3D,
    PerspectiveCamera,
    Scene,
    Shape,
    SphereGeometry,
    Vector3,
} from 'three';
import { HALVING_INTERVAL } from '../../model/supply.ts';
import type { HalvingInput } from '../bus.ts';
import { disposeTree, WHITE } from '../glow.ts';
import { castsAndCatches, KIT, lamp, lightRig, matte, metal, roundPlinth } from '../kit.ts';
import { approach, type Frame, frameOutline, type Machine } from '../machine.ts';

/** The eras drawn; by the ninth the reward is under a fifth of a bitcoin and its step a sliver. */
const ERAS = 9;
const INNER = 0.14;
const WIDTH = 0.27;
const GAP = 0.04;
/** The first era's step, for its 50 BTC a block. Every step is drawn to the same scale. */
const TALLEST = 2;
/** The later steps would be thinner than the stand's own surface detail, so every ring stands on this. */
const FOOT = 0.04;
const TURN = Math.PI * 2;
const GLASS = 0.16;
const RIMS = 0.5;
const ARM_Y = TALLEST + FOOT + 0.3;
const TICK_SECONDS = 1.6;
const RIM = INNER + ERAS * (WIDTH + GAP);
/** Marks round the dial, one for every 10,000 blocks of an era. */
const TICKS = 21;
const STAND = RIM + 0.5;

const innerOf = (era: number) => INNER + era * (WIDTH + GAP);
const middleOf = (era: number) => innerOf(era) + WIDTH / 2;
const heightOf = (era: number) => FOOT + TALLEST / 2 ** era;

/** One era's ring, or the part of it a hand sweeps between two shares of a lap, clockwise from the back. */
function ring(era: number, start: number, end: number): BufferGeometry {
    const inner = innerOf(era);
    const outer = inner + WIDTH;
    const share = Math.min(0.9999, Math.max(0.0005, end - start));
    const from = Math.PI / 2 - start * TURN;
    const to = from - share * TURN;
    const shape = new Shape();
    shape.absarc(0, 0, outer, from, to, true);
    shape.absarc(0, 0, inner, to, from, false);
    const geometry = new ExtrudeGeometry(shape, {
        depth: heightOf(era),
        bevelEnabled: false,
        curveSegments: Math.max(4, Math.ceil(72 * share)),
    });
    geometry.rotateX(-Math.PI / 2);
    return geometry;
}

/**
 * The halving clock: one ring per era of 210,000 blocks, each step exactly half as high as the one inside it,
 * because the reward halves. Finished eras are solid, the current one is filled up to the shown block, the rest
 * are glass. The arm goes round once an era, and every halving falls on the line at the back.
 */
export function createHalving(first: HalvingInput, page: boolean): Machine<HalvingInput> {
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 80);
    lightRig(scene, 3.8, 2);
    const stand = roundPlinth(STAND);
    const top = stand.top;
    scene.add(stand.group);
    const clock = new Group();
    clock.position.y = top;
    scene.add(clock);

    const solid = matte(KIT.orange.clone().multiplyScalar(0.84), 0.5, 0.2);
    solid.emissive.copy(KIT.orange);
    const filling = matte(KIT.orange, 0.45, 0.1);
    filling.emissive.copy(KIT.orange);
    const glass = new MeshStandardMaterial({
        color: KIT.cool,
        transparent: true,
        opacity: GLASS,
        roughness: 0.15,
        depthWrite: false,
    });
    const rims = new LineBasicMaterial({ color: KIT.cool, transparent: true, opacity: RIMS });

    const done: Mesh[] = [];
    const coming: Group[] = [];
    for (let era = 0; era < ERAS; era += 1) {
        const geometry = ring(era, 0, 1);
        done.push(castsAndCatches(new Mesh(geometry, solid)));
        const group = new Group();
        group.add(new Mesh(geometry, glass), new LineSegments(new EdgesGeometry(geometry, 30), rims));
        coming.push(group);
    }
    const current = castsAndCatches(new Mesh(ring(0, 0, 1), filling));
    const rest = new Mesh(ring(0, 0, 1), glass);
    const restRims = new LineSegments(new EdgesGeometry(rest.geometry, 30), rims);
    clock.add(...done, ...coming, current, rest, restRims);

    const passed = lamp(KIT.orange, 0.8);
    const ahead = metal();
    const ticks = Array.from({ length: TICKS }, (_, index) => {
        const mark = new Mesh(new BoxGeometry(0.16, 0.03, 0.035), ahead);
        const angle = Math.PI / 2 - (index / TICKS) * TURN;
        mark.position.set(Math.cos(angle) * (RIM + 0.17), 0.015, -Math.sin(angle) * (RIM + 0.17));
        mark.rotation.y = angle;
        return mark;
    });
    clock.add(...ticks);

    const line = new Mesh(new BoxGeometry(0.05, 0.03, RIM), lamp(KIT.warm, 1.1));
    line.position.set(0, 0.02, -RIM / 2);
    const gate = castsAndCatches(new Mesh(new BoxGeometry(0.09, 0.75, 0.09), matte(KIT.warm, 0.5)));
    gate.position.set(0, 0.375, -RIM - 0.08);
    const beacon = new Mesh(new SphereGeometry(0.1, 20, 14), lamp(KIT.warm, 1.3));
    beacon.position.set(0, 0.82, -RIM - 0.08);
    clock.add(line, gate, beacon);

    const steel = matte(KIT.warm.clone().multiplyScalar(0.55), 0.35, 0.45);
    const post = castsAndCatches(new Mesh(new CylinderGeometry(0.07, 0.07, ARM_Y, 20), steel));
    post.position.y = ARM_Y / 2;
    const hub = castsAndCatches(new Mesh(new CylinderGeometry(0.15, 0.15, 0.12, 28), steel));
    hub.position.y = ARM_Y;
    clock.add(post, hub);
    const arm = new Group();
    arm.position.y = ARM_Y;
    const beam = castsAndCatches(new Mesh(new BoxGeometry(1, 0.07, 0.09), steel));
    const drop = new Mesh(new BoxGeometry(0.025, 1, 0.025), lamp(WHITE, 0.9));
    const bead = castsAndCatches(new Mesh(new SphereGeometry(0.11, 24, 18), lamp(WHITE, 1.1)));
    arm.add(beam, drop, bead);
    clock.add(arm);

    const anchors = { done: new Vector3(), now: new Vector3(), next: new Vector3(), later: new Vector3() };
    // A tap tests hidden objects too, so each list holds only what the shown block puts in it.
    const parts: Record<'done' | 'now' | 'next' | 'later', Object3D[]> = {
        done: [],
        now: [],
        next: [line, gate, beacon],
        later: [],
    };
    anchors.next.set(0, top + 0.95, -RIM - 0.08);

    const aim = new Vector3();
    const direction = new Vector3();
    const outline = Array.from(
        { length: 16 },
        (_, index) => new Vector3(Math.cos((index / 16) * TURN) * STAND, 0, Math.sin((index / 16) * TURN) * STAND),
    );
    outline.push(new Vector3(0, top + ARM_Y + 0.1, 0));

    let input = first;
    let shown = first.height;
    let drawn = -1;
    let sinceTick = TICK_SECONDS;
    let room = 0;

    function draw(at: number): void {
        const eras = Math.max(0, at) / HALVING_INTERVAL;
        const era = Math.min(ERAS - 1, Math.floor(eras));
        const share = Math.min(1, eras - era);
        const key = era * 10_000 + Math.round(share * 2_000);
        if (key === drawn) return;
        drawn = key;
        done.forEach((mesh, index) => {
            mesh.visible = index < era;
        });
        coming.forEach((group, index) => {
            group.visible = index > era;
        });
        parts.done = done.slice(0, era);
        parts.now = [current, rest, arm];
        parts.later = coming.slice(era + 1);
        current.geometry.dispose();
        rest.geometry.dispose();
        restRims.geometry.dispose();
        current.geometry = ring(era, 0, share);
        rest.geometry = ring(era, share, 1);
        restRims.geometry = new EdgesGeometry(rest.geometry, 30);
        rest.visible = share < 1;
        restRims.visible = share < 1;
        ticks.forEach((mark, index) => {
            mark.material = index / TICKS <= share ? passed : ahead;
        });

        const reach = middleOf(era);
        const angle = Math.PI / 2 - share * TURN;
        arm.rotation.y = angle;
        beam.scale.x = reach + 0.2;
        beam.position.x = (reach + 0.2) / 2;
        const landing = heightOf(era) + 0.11 - ARM_Y;
        bead.position.set(reach, landing, 0);
        drop.scale.y = -landing;
        drop.position.set(reach, landing / 2, 0);
        anchors.now.set(Math.cos(angle) * reach, top + ARM_Y + landing + 0.16, -Math.sin(angle) * reach);
        const labelled = Math.min(1, Math.max(0, era - 1));
        anchors.done.set(0, top + heightOf(labelled) + 0.05, middleOf(labelled));
        const later = Math.min(ERAS - 1, era + 2);
        anchors.later.set(middleOf(later), top + heightOf(later) + 0.04, 0);
    }

    function frame(frame: Frame): void {
        shown = frame.still ? input.height : approach(shown, input.height, 3.2, frame.delta);
        if (Math.abs(shown - input.height) < 1) shown = input.height;
        draw(shown);
        sinceTick += frame.delta;
        const tick = frame.still ? 0 : Math.max(0, 1 - sinceTick / TICK_SECONDS);
        const pulse = frame.still ? 0 : Math.sin(frame.seconds * 2.4) * 0.15;
        const picked = page ? input.focus : null;
        solid.emissiveIntensity = picked === 'done' ? 0.22 : 0;
        filling.emissiveIntensity = (picked === 'now' ? 0.3 : 0.1) + pulse * 0.2;
        bead.material.emissiveIntensity = 1.1 + pulse + tick * 2;
        beacon.material.emissiveIntensity = picked === 'next' ? 2.4 : 1.3;
        line.material.emissiveIntensity = picked === 'next' ? 2.2 : 1.1;
        glass.opacity = picked === 'later' ? GLASS * 2 : GLASS;
        rims.opacity = picked === 'later' ? 0.9 : RIMS;

        const wantedRoom = page ? (input.room ?? 0) : 0;
        room = frame.still ? wantedRoom : approach(room, wantedRoom, 6, frame.delta);
        const swing = 0.42 + frame.turn + frame.pointer.x * 0.25 + (page ? 0 : Math.sin(frame.seconds * 0.15) * 0.12);
        const lift = 0.68 - frame.pointer.y * 0.08;
        direction.set(Math.sin(swing) * Math.cos(lift), Math.sin(lift), Math.cos(swing) * Math.cos(lift));
        // A tall box has height to spare, so the clock is lifted off its middle; a wide one needs all of it.
        const wide = MathUtils.clamp((frame.aspect / (1 - room) - 0.8) / 0.7, 0, 1);
        aim.set(0, top + MathUtils.lerp(page ? -0.5 : 0.1, 0.5, wide), 0);
        frameOutline(camera, frame.aspect, room, outline, aim, direction, 0.9);
    }

    return {
        scene,
        camera,
        anchors,
        parts,
        set(next) {
            if (next.height === input.height + 1) sinceTick = 0;
            input = next;
        },
        frame,
        dispose() {
            disposeTree(scene);
        },
    };
}
