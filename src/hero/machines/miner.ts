import {
    BoxGeometry,
    CanvasTexture,
    CatmullRomCurve3,
    Color,
    CylinderGeometry,
    Fog,
    Group,
    InstancedMesh,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    PerspectiveCamera,
    PlaneGeometry,
    PointLight,
    Scene,
    SphereGeometry,
    SpotLight,
    SRGBColorSpace,
    TorusGeometry,
    TubeGeometry,
    Vector3,
} from 'three';
import { TOKENS } from '../../styles/tokens.ts';
import type { MinerInput } from '../bus.ts';
import { disposeTree, seeds } from '../glow.ts';
import { castsAndCatches, KIT, lamp, lightRig, matte, metal, plinth, setInstance } from '../kit.ts';
import { approach, type Frame, fitPoints, type Machine } from '../machine.ts';

const UNITS = 3;
const FANS_PER_UNIT = 2;
const LEDS_PER_UNIT = 6;
/** The block being built holds 5 by 5 by 5 cubes; they light up as the best hash gets closer to the target. */
const SIDE = 5;
const CELLS = SIDE ** 3;
const CELL = 0.2;
const BOX = 1.15;
const PAYMENTS = 40;
const PULSES_PER_CABLE = 2;
const FAN_TOP_SPEED = 18;
const CABLE_RADIUS = 0.035;

const RIG = new Vector3(-1.4, 0, -0.3);
const BLOCK = new Vector3(2.1, 1.75, 0.1);
const TRAY = new Vector3(-2.4, 0, 1.55);

function formatCount(value: number): string {
    return Math.round(value).toLocaleString('en-US');
}

function fanSpeed(rate: number): number {
    return rate <= 0 ? 0 : Math.min(FAN_TOP_SPEED, 4 + Math.log10(rate + 1) * 2.6);
}

/**
 * A mining rig on a stand. Its fans and lights run only while this browser hashes, its screen shows the real count
 * and the best hash so far, and the block beside it fills as that best hash gets closer to the target.
 */
export function createMiner(first: MinerInput, page: boolean): Machine<MinerInput> {
    const scene = new Scene();
    scene.fog = new Fog(TOKENS.void, 16, 34);
    const camera = new PerspectiveCamera(30, 1, 0.1, 80);
    lightRig(scene, 5, 2);

    const stand = plinth(7.4, 4.6);
    scene.add(stand.group);
    const top = stand.top;

    const dark = matte(KIT.dark, 0.6, 0.2);
    const rig = new Group();
    rig.position.set(RIG.x, top, RIG.z);
    for (const [x, z] of [
        [-1.25, -0.75],
        [1.25, -0.75],
        [-1.25, 0.75],
        [1.25, 0.75],
    ] as const) {
        const post = new Mesh(new BoxGeometry(0.08, 2.5, 0.08), dark);
        post.position.set(x, 1.25, z);
        rig.add(post);
    }
    const blade = new BoxGeometry(0.17, 0.05, 0.01);
    const bladeMaterial = matte(KIT.metal.clone().multiplyScalar(1.4), 0.5, 0.3);
    const fans: Group[] = [];
    const leds: MeshStandardMaterial[] = [];
    for (let unit = 0; unit < UNITS; unit += 1) {
        const y = 0.45 + unit * 0.72;
        const shelf = new Mesh(new BoxGeometry(2.6, 0.05, 1.6), dark);
        shelf.position.y = y - 0.3;
        const box = new Mesh(new BoxGeometry(2.3, 0.52, 1.3), metal());
        box.position.y = y;
        rig.add(shelf, box);
        for (let f = 0; f < FANS_PER_UNIT; f += 1) {
            const x = f === 0 ? -0.62 : 0.62;
            const ring = new Mesh(new TorusGeometry(0.21, 0.035, 10, 32), dark);
            ring.position.set(x, y, 0.66);
            const fan = new Group();
            fan.position.set(x, y, 0.665);
            for (let b = 0; b < 5; b += 1) {
                const arm = new Group();
                arm.rotation.z = (b / 5) * Math.PI * 2;
                const vane = new Mesh(blade, bladeMaterial);
                vane.position.x = 0.09;
                vane.rotation.x = 0.5;
                arm.add(vane);
                fan.add(arm);
            }
            rig.add(ring, fan);
            fans.push(fan);
        }
        for (let l = 0; l < LEDS_PER_UNIT; l += 1) {
            const material = lamp(l % 3 === 0 ? KIT.orange : new Color(TOKENS.inkCool), 0.3);
            const led = new Mesh(new BoxGeometry(0.05, 0.05, 0.02), material);
            led.position.set(-0.15 + l * 0.06, y + 0.17, 0.66);
            rig.add(led);
            leds.push(material);
        }
    }

    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 512;
    screenCanvas.height = 192;
    const screenTexture = new CanvasTexture(screenCanvas);
    screenTexture.colorSpace = SRGBColorSpace;
    const screen = new Mesh(
        new PlaneGeometry(2.1, 0.79),
        new MeshBasicMaterial({ map: screenTexture, toneMapped: false }),
    );
    const bezel = new Mesh(new BoxGeometry(2.25, 0.92, 0.08), dark);
    for (const part of [screen, bezel]) {
        part.position.set(0, 2.72, part === screen ? 0.2 : 0.15);
        part.rotation.x = -0.12;
    }
    rig.add(bezel, screen);
    scene.add(castsAndCatches(rig));

    const block = new Group();
    block.position.set(BLOCK.x, top + BLOCK.y, BLOCK.z);
    const edge = lamp(KIT.orange, 1.1);
    const half = BOX / 2;
    for (const axis of [0, 1, 2]) {
        for (const a of [-1, 1]) {
            for (const b of [-1, 1]) {
                const size = [0.06, 0.06, 0.06];
                size[axis] = BOX + 0.06;
                const beam = new Mesh(new BoxGeometry(size[0], size[1], size[2]), edge);
                const at = [a * half, b * half];
                if (axis === 0) beam.position.set(0, at[0] ?? 0, at[1] ?? 0);
                if (axis === 1) beam.position.set(at[0] ?? 0, 0, at[1] ?? 0);
                if (axis === 2) beam.position.set(at[0] ?? 0, at[1] ?? 0, 0);
                block.add(beam);
            }
        }
    }
    const cube = new BoxGeometry(0.15, 0.15, 0.15);
    const cells = new InstancedMesh(
        cube,
        new MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, emissive: KIT.orange, emissiveIntensity: 0.25 }),
        CELLS,
    );
    const shades = [KIT.orange, new Color(TOKENS.inkWarm), KIT.orange.clone().multiplyScalar(0.85)];
    const cellAt: Vector3[] = [];
    for (let i = 0; i < CELLS; i += 1) {
        const layer = Math.floor(i / (SIDE * SIDE));
        const row = Math.floor(i / SIDE) % SIDE;
        cellAt.push(new Vector3(((i % SIDE) - 2) * CELL, (layer - 2) * CELL, (row - 2) * CELL));
        cells.setColorAt(i, shades[i % shades.length] ?? KIT.orange);
        setInstance(cells, i, cellAt[i] as Vector3, 0);
    }
    const core = new PointLight(KIT.orange, 6, 6, 1.4);
    const reach = new Mesh(new BoxGeometry(BOX, BOX, BOX), new MeshBasicMaterial({ visible: false }));
    block.add(cells, core, reach);
    scene.add(block);

    const pedestal = new Mesh(new CylinderGeometry(0.55, 0.7, 0.3, 32), dark);
    pedestal.position.set(BLOCK.x, top + 0.15, BLOCK.z);
    const ring = new Mesh(new TorusGeometry(0.56, 0.025, 8, 48), lamp(KIT.orange, 2));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(BLOCK.x, top + 0.31, BLOCK.z);
    scene.add(castsAndCatches(pedestal), ring);

    const cable = matte(KIT.dark, 0.7, 0.2);
    const curves: CatmullRomCurve3[] = [];
    const resting = top + CABLE_RADIUS;
    for (let i = 0; i < UNITS; i += 1) {
        const z = BLOCK.z + (i - 1) * 0.2;
        const side = BLOCK.x - Math.sqrt(0.7 ** 2 - (z - BLOCK.z) ** 2);
        const path = new CatmullRomCurve3(
            [
                new Vector3(RIG.x + 1.25, top + 0.45 + i * 0.72, RIG.z - 0.3),
                new Vector3(RIG.x + 1.45, top + 0.25, -0.5 + i * 0.1),
                new Vector3(0.35, resting, -0.35 + i * 0.15),
                new Vector3(0.95, resting, z - 0.05),
                new Vector3(side - 0.1, resting, z),
                new Vector3(side + 0.12, top + 0.1, z),
            ],
            false,
            'centripetal',
        );
        // A smooth curve swings past its points, so it is resampled and held on the stand where it would sink in.
        const curve = new CatmullRomCurve3(
            path.getSpacedPoints(64).map((point) => point.setY(Math.max(point.y, resting))),
        );
        curves.push(curve);
        scene.add(castsAndCatches(new Mesh(new TubeGeometry(curve, 96, CABLE_RADIUS, 8), cable)));
    }
    const pulseMaterial = lamp(new Color(TOKENS.inkWarm).lerp(KIT.orange, 0.5), 4);
    const pulseGeometry = new SphereGeometry(0.05, 12, 12);
    const pulses = curves.flatMap((curve, i) =>
        Array.from({ length: PULSES_PER_CABLE }, (_, k) => {
            const mesh = new Mesh(pulseGeometry, pulseMaterial);
            mesh.visible = false;
            scene.add(mesh);
            return { mesh, curve, t: k / PULSES_PER_CABLE + i * 0.17 };
        }),
    );

    const tray = new Mesh(new BoxGeometry(1.5, 0.08, 1.1), dark);
    tray.position.set(TRAY.x, top + 0.04, TRAY.z);
    const payments = new InstancedMesh(cube, matte(new Color(0xffffff), 0.5, 0.1), PAYMENTS);
    const scatter = seeds(PAYMENTS * 3, 21);
    const fees = [new Color(TOKENS.inkCool), new Color(TOKENS.inkWarm), KIT.orange];
    for (let i = 0; i < PAYMENTS; i += 1) {
        const at = new Vector3(
            TRAY.x - 0.55 + (i % 8) * 0.16,
            top + 0.16 + Math.floor(i / 24) * 0.16,
            TRAY.z - 0.35 + (Math.floor(i / 8) % 3) * 0.2 + (scatter[i * 3] ?? 0) * 0.05,
        );
        setInstance(payments, i, at, 0.7 + (scatter[i * 3 + 1] ?? 0) * 0.5, (scatter[i * 3 + 2] ?? 0) * 0.6);
        payments.setColorAt(i, fees[i % fees.length] ?? KIT.orange);
    }
    scene.add(castsAndCatches(tray), castsAndCatches(payments));

    const spot = new SpotLight(new Color(TOKENS.inkWarm), 0, 9, 0.32, 0.7, 1.2);
    spot.position.set(0, top + 5.5, 2.4);
    scene.add(spot, spot.target);
    const spotAim = new Vector3();
    let spotPower = 0;
    let room = 0;

    const parts = {
        rig: [rig],
        block: [block, pedestal, ring],
        tray: [tray, payments],
    };

    const anchors = {
        rig: new Vector3(RIG.x, top + 3.3, RIG.z),
        block: new Vector3(BLOCK.x, top + BLOCK.y + 0.85, BLOCK.z),
        tray: new Vector3(TRAY.x, top + 0.55, TRAY.z),
    };

    const wide = [
        new Vector3(-3.8, 0, -2.4),
        new Vector3(3.8, 0, -2.4),
        new Vector3(-3.8, 0, 2.4),
        new Vector3(3.8, 0, 2.4),
        new Vector3(RIG.x, top + 3.25, RIG.z),
        new Vector3(BLOCK.x, top + BLOCK.y + 0.8, BLOCK.z),
    ];
    // On its page the rig's label stands above the rig, so the view keeps room for it.
    if (page) wide.push(new Vector3(RIG.x, top + 4.1, RIG.z));
    const aim = new Vector3(0.2, top + 0.15, 0);
    const direction = new Vector3();

    let input = first;
    let hashes = 0;
    let fresh = 0;
    let rate = 0;
    let spin = 0;
    let shown = 0;
    let flash = 0;
    let lastBest = first.best;
    let painted = '';

    function paintScreen(): void {
        const best = input.best >= 0 ? `${input.best} bits` : '—';
        const key = `${formatCount(hashes)}|${best}|${input.needed}`;
        if (key === painted) return;
        painted = key;
        const c = screenCanvas.getContext('2d');
        if (!c) return;
        c.fillStyle = TOKENS.void;
        c.fillRect(0, 0, 512, 192);
        c.font = `500 26px ${TOKENS.fontMono}`;
        const row = (label: string, value: string, y: number, color: string) => {
            c.fillStyle = TOKENS.inkDim;
            c.fillText(label, 26, y);
            c.fillStyle = color;
            c.fillText(value, 170, y);
        };
        row('HASHES', formatCount(hashes), 52, TOKENS.ink);
        row('BEST', best, 100, TOKENS.btc);
        row('NEEDS', `${input.needed} bits`, 148, TOKENS.inkDim);
        c.fillStyle = TOKENS.edge;
        c.fillRect(26, 166, 460, 8);
        c.fillStyle = TOKENS.btc;
        c.fillRect(26, 166, 460 * Math.min(1, Math.max(0, input.best) / Math.max(1, input.needed)), 8);
        screenTexture.needsUpdate = true;
    }

    function set(next: MinerInput): void {
        if (next.tally) {
            let total = 0;
            for (const count of next.tally) total += count;
            hashes += total;
            fresh += total;
        }
        if (next.best > lastBest || (next.real !== null && input.real === null)) flash = 1;
        lastBest = next.best;
        input = next;
        paintScreen();
    }

    paintScreen();

    function fill(): number {
        if (input.real !== null) return CELLS;
        if (input.best < 0) return 0;
        return Math.round(CELLS * Math.min(1, input.best / Math.max(1, input.needed)));
    }

    function frame(frame: Frame): void {
        const delta = frame.delta;
        if (delta > 0) {
            rate = rate * 0.9 + (fresh / delta) * 0.1;
            fresh = 0;
        }
        const running = !frame.still && rate > 1;
        spin = frame.still ? 0 : approach(spin, running ? fanSpeed(rate) : 0, 1.5, delta);
        for (const fan of fans) fan.rotation.z -= spin * delta;
        leds.forEach((led, i) => {
            led.emissiveIntensity = running && Math.sin(frame.seconds * 9 + i * 1.7) > 0.3 ? 3 : 0.3;
        });
        for (const pulse of pulses) {
            pulse.mesh.visible = running;
            if (!running) continue;
            pulse.t = (pulse.t + delta * (0.15 + spin * 0.02)) % 1;
            pulse.mesh.position.copy(pulse.curve.getPointAt(pulse.t));
        }

        const goal = fill();
        shown = frame.still ? goal : approach(shown, goal, 3, delta);
        const lit = Math.round(shown);
        for (let i = 0; i < CELLS; i += 1) setInstance(cells, i, cellAt[i] as Vector3, i < lit ? 1 : 0);
        cells.instanceMatrix.needsUpdate = true;

        flash = frame.still ? 0 : Math.max(0, flash - delta * 1.2);
        if (!frame.still) block.rotation.y += delta * 0.35;
        block.position.y = top + BLOCK.y + (frame.still ? 0 : Math.sin(frame.seconds * 1.4) * 0.06);
        block.scale.setScalar(1 + flash * 0.2);
        edge.emissiveIntensity = 1.1 + flash * 5;
        core.intensity = 4 + (lit / CELLS) * 6 + flash * 30;

        const picked = page && input.focus ? anchors[input.focus as keyof typeof anchors] : undefined;
        spotPower = frame.still ? (picked ? 1 : 0) : approach(spotPower, picked ? 1 : 0, 6, delta);
        spot.intensity = spotPower * 160;
        if (picked) {
            spotAim.set(picked.x, top + 0.6, picked.z);
            spot.target.position.copy(spotAim);
            spot.position.set(picked.x + 0.6, top + 5.5, picked.z + 2.4);
        }
        const swing = 0.32 + frame.turn + frame.pointer.x * 0.25 + (page ? 0 : Math.sin(frame.seconds * 0.15) * 0.12);
        const lift = 0.42 - frame.pointer.y * 0.08;
        direction.set(Math.sin(swing) * Math.cos(lift), Math.sin(lift), Math.cos(swing) * Math.cos(lift));
        room = frame.still ? input.room : approach(room, page ? input.room : 0, 6, delta);
        const share = 1 - room;
        // The scene is fitted into the box's upper share, then drawn from the top of the box downwards.
        camera.aspect = frame.aspect / share;
        camera.clearViewOffset();
        const distance = fitPoints(camera, wide, aim, direction, 0.9);
        camera.position.copy(aim).addScaledVector(direction, distance);
        camera.lookAt(aim);
        if (room > 0.001) camera.setViewOffset(frame.aspect, share, 0, 0, frame.aspect, 1);
    }

    return {
        scene,
        camera,
        anchors,
        parts,
        set,
        frame,
        dispose() {
            screenTexture.dispose();
            disposeTree(scene);
        },
    };
}
