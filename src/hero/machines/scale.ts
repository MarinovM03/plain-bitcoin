import {
    BoxGeometry,
    CylinderGeometry,
    Group,
    InstancedMesh,
    MathUtils,
    Mesh,
    MeshBasicMaterial,
    type MeshStandardMaterial,
    PerspectiveCamera,
    Scene,
    Vector3,
} from 'three';
import { PERIOD } from '../../model/difficulty.ts';
import type { ScaleInput } from '../bus.ts';
import { disposeTree } from '../glow.ts';
import { castsAndCatches, KIT, lamp, lightRig, matte, plinth, setInstance } from '../kit.ts';
import { approach, type Frame, frameOutline, type Machine } from '../machine.ts';

/** Every cube is this many blocks, so a whole period of 2,016 is 252 of them. */
const BLOCKS_PER_CUBE = 8;
const CUBES = PERIOD / BLOCKS_PER_CUBE;
const ROW = 6;
const PITCH = 0.172;
const CUBE = 0.155;

const ARM = 1.8;
const PIVOT = 2.75;
const DROP = 1.85;
const YOKE = 0.66;
/** The beam is as far over as it goes when one pan holds this many more blocks than the other. */
const FULL_GAP = 100;
/** The needle's last mark either way, in percent; a bigger change stays there. */
const FULL_CHANGE = 10;
const MAX_TILT = 0.27;
const MAX_NEEDLE = 1.05;
const DIAL = 0.82;
/** Marks either side of the middle one, each two percent. */
const MARKS = 5;
/** One lamp along the stand for each day of a two-week period kept at the ten-minute pace. */
const DAYS = 14;

function pileSpot(index: number, out: Vector3): Vector3 {
    const within = index % (ROW * ROW);
    return out.set(
        ((within % ROW) - (ROW - 1) / 2) * PITCH,
        0.04 + Math.floor(index / (ROW * ROW)) * PITCH + CUBE / 2,
        (Math.floor(within / ROW) - (ROW - 1) / 2) * PITCH,
    );
}

/**
 * A balance for the two-week difficulty period. The left pan holds the blocks a ten-minute pace would have found by
 * now, the right one the blocks really found, and the beam leans to the side with more. The needle is the estimated
 * change: to the right when mining is set to get harder, to the left when it gets easier.
 */
export function createScale(first: ScaleInput, page: boolean): Machine<ScaleInput> {
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 80);
    lightRig(scene, 3.8, 2);
    const stand = plinth(5.6, 3);
    const top = stand.top;
    const pivot = top + PIVOT;
    scene.add(stand.group);

    const body = matte(KIT.metal.clone().multiplyScalar(2.6), 0.45, 0.25);
    const foot = new Mesh(new CylinderGeometry(0.55, 0.68, 0.16, 48), body);
    foot.position.y = top + 0.08;
    const column = new Mesh(new CylinderGeometry(0.1, 0.16, PIVOT - 0.1, 24), body);
    column.position.y = top + PIVOT / 2;
    const hub = new Mesh(new CylinderGeometry(0.2, 0.2, 0.34, 32), body);
    hub.rotation.x = Math.PI / 2;
    hub.position.y = pivot;
    const cap = new Mesh(new CylinderGeometry(0.09, 0.09, 0.02, 32), lamp(KIT.orange, 1.2));
    cap.rotation.x = Math.PI / 2;
    cap.position.set(0, pivot, 0.18);
    for (const mesh of [foot, column, hub]) scene.add(castsAndCatches(mesh));
    scene.add(cap);

    const beam = new Group();
    beam.position.y = pivot;
    const bar = castsAndCatches(new Mesh(new BoxGeometry(ARM * 2 + 0.2, 0.13, 0.16), body));
    beam.add(bar);
    scene.add(beam);

    const dial = new Group();
    dial.position.set(0, pivot, -0.12);
    const face = castsAndCatches(
        new Mesh(
            new CylinderGeometry(DIAL + 0.14, DIAL + 0.14, 0.06, 64, 1, false, Math.PI / 2, Math.PI),
            matte(KIT.metal, 0.7, 0.1),
        ),
    );
    face.rotation.x = Math.PI / 2;
    dial.add(face);
    const ticks = Array.from({ length: MARKS * 2 + 1 }, (_, i) => {
        const side = (i - MARKS) / MARKS;
        const angle = side * MAX_NEEDLE;
        const light = lamp(KIT.warm);
        const tick = new Mesh(new BoxGeometry(side === 0 ? 0.04 : 0.025, side === 0 ? 0.16 : 0.1, 0.02), light);
        tick.position.set(Math.sin(angle) * DIAL, Math.cos(angle) * DIAL, 0.045);
        tick.rotation.z = -angle;
        dial.add(tick);
        return { light, side };
    });
    const needleLamp = lamp(KIT.orange, 1.6);
    const needle = new Group();
    const hand = new Mesh(new BoxGeometry(0.035, DIAL - 0.1, 0.02), needleLamp);
    hand.position.y = (DIAL - 0.1) / 2;
    needle.position.z = 0.07;
    needle.add(hand);
    dial.add(needle);
    scene.add(dial);

    const cube = new BoxGeometry(CUBE, CUBE, CUBE);
    const hidden = new MeshBasicMaterial({ visible: false });
    function pan(material: MeshStandardMaterial) {
        const group = new Group();
        const dish = new Mesh(new BoxGeometry(1.2, 0.06, 1.5), matte(KIT.metal.clone().multiplyScalar(1.8), 0.45, 0.3));
        const hook = new Mesh(new BoxGeometry(0.1, 0.07, YOKE * 2 + 0.07), body);
        hook.position.y = DROP - 0.06;
        group.add(dish, hook);
        for (const z of [-YOKE, YOKE]) {
            const rod = new Mesh(new BoxGeometry(0.06, DROP - 0.06, 0.06), body);
            rod.position.set(0, DROP / 2 - 0.03, z);
            group.add(rod);
        }
        castsAndCatches(group);
        const pile = castsAndCatches(new InstancedMesh(cube, material, CUBES));
        pile.frustumCulled = false;
        const hit = new Mesh(new BoxGeometry(1.2, 1.2, 1.5), hidden);
        hit.position.y = 0.6;
        group.add(pile, hit);
        scene.add(group);
        return { group, pile, label: 0 };
    }
    const foundInk = matte(KIT.orange, 0.5, 0.15);
    foundInk.emissive.copy(KIT.orange);
    const expectedInk = matte(KIT.cool.clone().multiplyScalar(0.75), 0.5, 0.1);
    expectedInk.emissive.copy(KIT.cool);
    const expected = pan(expectedInk);
    const found = pan(foundInk);

    const days = Array.from({ length: DAYS }, (_, i) => {
        const light = lamp(KIT.orange, 0);
        const mesh = new Mesh(new BoxGeometry(0.29, 0.05, 0.1), light);
        mesh.position.set((i - (DAYS - 1) / 2) * 0.36, top + 0.03, 1.28);
        scene.add(mesh);
        return { mesh, light };
    });

    const anchors = {
        expected: new Vector3(),
        found: new Vector3(),
        change: new Vector3(0, pivot + DIAL + 0.16, 0),
        period: new Vector3(0.18, top + 0.08, 1.3),
    };
    const parts = {
        expected: [expected.group],
        found: [found.group],
        change: [dial],
        period: days.map((day) => day.mesh),
    };

    let input = first;
    let lean = 0;
    let point = 0;
    let room = 0;

    const spot = new Vector3();
    function pile(target: typeof found, blocks: number): void {
        const cubes = Math.min(CUBES, Math.max(0, blocks) / BLOCKS_PER_CUBE);
        const count = Math.ceil(cubes - 1e-9);
        for (let i = 0; i < count; i += 1) {
            const size = Math.cbrt(Math.min(1, cubes - i));
            pileSpot(i, spot);
            spot.y -= (CUBE * (1 - size)) / 2;
            setInstance(target.pile, i, spot, size);
        }
        target.pile.count = count;
        target.label = Math.min(DROP, Math.ceil(count / (ROW * ROW)) * PITCH + 0.45);
        target.pile.instanceMatrix.needsUpdate = true;
        target.pile.boundingSphere = null;
    }

    function set(next: ScaleInput): void {
        input = next;
        pile(found, next.found);
        pile(expected, next.expected ?? 0);
        const change = next.change;
        for (const { light, side } of ticks) {
            const mark = side * FULL_CHANGE;
            const lit = change !== null && mark * change > 0 && Math.abs(mark) <= Math.abs(change);
            light.emissive.copy(lit ? KIT.orange : KIT.warm);
            light.emissiveIntensity = lit ? 1.6 : side === 0 ? 0.9 : 0.35;
        }
        needleLamp.emissiveIntensity = change === null ? 0.15 : 1.6;
    }
    set(first);

    const aim = new Vector3(0, top + 1.3, 0);
    const direction = new Vector3();
    const outline = [-1, 1].flatMap((side) => [
        new Vector3(side * 2.85, 0, 1.55),
        new Vector3(side * 2.85, 0, -1.55),
        new Vector3(side * (ARM + 0.6), pivot + 0.5, 0.7),
        new Vector3(side * 0.6, pivot + DIAL + 0.4, 0),
    ]);

    function frame(frame: Frame): void {
        const gap = input.expected === null ? 0 : (input.found - input.expected) / FULL_GAP;
        const wantedLean = MathUtils.clamp(gap, -1, 1);
        const wantedPoint = MathUtils.clamp((input.change ?? 0) / FULL_CHANGE, -1, 1);
        lean = frame.still ? wantedLean : approach(lean, wantedLean, 1.8, frame.delta);
        point = frame.still ? wantedPoint : approach(point, wantedPoint, 2.4, frame.delta);
        // A slow sway around where it rests, as a hung balance has.
        const tilt = -(lean + (frame.still ? 0 : Math.sin(frame.seconds * 0.9) * 0.02)) * MAX_TILT;
        beam.rotation.z = tilt;
        needle.rotation.z = -point * MAX_NEEDLE;
        for (const [side, target, anchor] of [
            [-1, expected, anchors.expected],
            [1, found, anchors.found],
        ] as const) {
            const x = Math.cos(tilt) * ARM * side;
            const y = pivot + Math.sin(tilt) * ARM * side - DROP;
            target.group.position.set(x, y, 0);
            anchor.set(x, y + target.label, 0);
        }

        const picked = page ? input.focus : null;
        foundInk.emissiveIntensity = picked === 'found' ? 0.28 : 0.04;
        expectedInk.emissiveIntensity = picked === 'expected' ? 0.35 : 0.06;
        const done = (Math.min(PERIOD, input.found) / PERIOD) * DAYS;
        const pulse = frame.still ? 0 : Math.sin(frame.seconds * 2.4) * 0.25;
        days.forEach(({ light }, i) => {
            const share = MathUtils.clamp(done - i, 0, 1);
            const today = share > 0 && share < 1;
            light.emissiveIntensity = (picked === 'period' ? 1.5 : 1) * (today ? 0.35 + share * 0.5 + pulse : share);
        });

        const wantedRoom = page ? (input.room ?? 0) : 0;
        room = frame.still ? wantedRoom : approach(room, wantedRoom, 6, frame.delta);
        const swing = 0.3 + frame.turn + frame.pointer.x * 0.22 + (page ? 0 : Math.sin(frame.seconds * 0.15) * 0.1);
        const rise = 0.28 - frame.pointer.y * 0.08;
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
            for (const { pile } of [expected, found]) pile.dispose();
        },
    };
}
