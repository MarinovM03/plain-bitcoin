import {
    BoxGeometry,
    ConeGeometry,
    CylinderGeometry,
    Group,
    MathUtils,
    Mesh,
    MeshStandardMaterial,
    PerspectiveCamera,
    Scene,
    TorusGeometry,
    Vector3,
} from 'three';
import { TOKENS } from '../../styles/tokens.ts';
import type { VaultInput } from '../bus.ts';
import { disposeTree, WHITE } from '../glow.ts';
import { castsAndCatches, KIT, lamp, lightRig, matte, plinth } from '../kit.ts';
import { approach, type Frame, frameOutline, type Machine } from '../machine.ts';
import { texture } from '../print.ts';

const SAFE_X = -2;
const CASE_X = 0;
const PLAQUE_X = 2;
const CASE_W = 1.15;
const CASE_H = 1.25;
const CASE_D = 0.9;
const SLATS = 9;
const SLAT_H = (CASE_H - 0.3) / SLATS;

/** A key: the ring, the shaft and its teeth, standing on end. */
function key(material: MeshStandardMaterial): Group {
    const group = new Group();
    const ring = new Mesh(new TorusGeometry(0.16, 0.045, 12, 40), material);
    ring.position.y = 0.5;
    const shaft = new Mesh(new BoxGeometry(0.06, 0.5, 0.05), material);
    shaft.position.y = 0.11;
    group.add(ring, shaft);
    for (const [y, width] of [
        [-0.08, 0.16],
        [0.02, 0.11],
    ] as const) {
        const tooth = new Mesh(new BoxGeometry(width, 0.06, 0.05), material);
        tooth.position.set(width / 2, y, 0);
        group.add(tooth);
    }
    return group;
}

/**
 * Where an address's key stands, as three cases in a row. The private key sits in a closed safe and never leaves it.
 * The public key, made from it, waits behind a shutter that opens once the key is on chain. The address, made from
 * the public key, stands out in the open.
 */
export function createVault(first: VaultInput, page: boolean): Machine<VaultInput> {
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 60);
    lightRig(scene, 3.6, 2);
    const stand = plinth(6.4, 2.3);
    const top = stand.top;
    scene.add(stand.group);
    const body = matte(KIT.metal.clone().multiplyScalar(1.6), 0.5, 0.3);
    const darker = matte(KIT.metal.clone().multiplyScalar(1.1), 0.55, 0.3);

    const safe = new Group();
    safe.position.set(SAFE_X, top, 0);
    const box = new Mesh(new BoxGeometry(1.15, 1.2, 1), body);
    box.position.y = 0.6;
    const door = new Mesh(new BoxGeometry(0.95, 1, 0.05), darker);
    door.position.set(0, 0.6, 0.52);
    const dial = new Mesh(new CylinderGeometry(0.17, 0.17, 0.06, 40), body);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(-0.12, 0.68, 0.57);
    const dialRing = new Mesh(new TorusGeometry(0.19, 0.012, 6, 48), lamp(KIT.warm, 0.7));
    dialRing.position.set(-0.12, 0.68, 0.56);
    const handle = new Mesh(new BoxGeometry(0.06, 0.32, 0.06), body);
    handle.position.set(0.3, 0.6, 0.58);
    const safeLamp = lamp(KIT.warm, 1);
    const shut = new Mesh(new BoxGeometry(0.16, 0.04, 0.02), safeLamp);
    shut.position.set(0.3, 0.92, 0.555);
    safe.add(box, door, dial, dialRing, handle, shut);
    scene.add(castsAndCatches(safe));

    const keyCase = new Group();
    keyCase.position.set(CASE_X, top, 0);
    const base = new Mesh(new BoxGeometry(CASE_W, 0.16, CASE_D), body);
    base.position.y = 0.08;
    const back = new Mesh(new BoxGeometry(CASE_W, CASE_H, 0.06), darker);
    back.position.set(0, CASE_H / 2, -CASE_D / 2 + 0.03);
    const lid = new Mesh(new BoxGeometry(CASE_W, 0.08, CASE_D), body);
    lid.position.y = CASE_H - 0.04;
    keyCase.add(base, back, lid);
    for (const side of [-1, 1]) {
        const wall = new Mesh(new BoxGeometry(0.06, CASE_H, CASE_D), body);
        wall.position.set(side * (CASE_W / 2 - 0.03), CASE_H / 2, 0);
        keyCase.add(wall);
    }
    const housing = new Mesh(new BoxGeometry(CASE_W + 0.04, 0.2, 0.2), body);
    housing.position.set(0, CASE_H - 0.14, CASE_D / 2);
    keyCase.add(housing);
    const keyInk = lamp(KIT.orange, 0);
    const publicKey = key(keyInk);
    publicKey.position.set(0, 0.3, 0);
    const caseLamp = lamp(KIT.orange, 0);
    const sign = new Mesh(new BoxGeometry(0.5, 0.035, 0.02), caseLamp);
    sign.position.set(0, CASE_H - 0.14, CASE_D / 2 + 0.105);
    keyCase.add(publicKey, sign);
    const slatSteel = matte(KIT.metal.clone().multiplyScalar(2.1), 0.45, 0.35);
    const slatShape = new BoxGeometry(CASE_W - 0.14, SLAT_H - 0.012, 0.03);
    const slats = Array.from({ length: SLATS }, () => {
        const slat = new Mesh(slatShape, slatSteel);
        keyCase.add(slat);
        return slat;
    });
    scene.add(castsAndCatches(keyCase));
    publicKey.traverse((part) => {
        part.castShadow = false;
    });

    const plaque = new Group();
    plaque.position.set(PLAQUE_X, top, 0);
    const podium = new Mesh(new CylinderGeometry(0.5, 0.58, 0.2, 48), body);
    podium.position.y = 0.1;
    const post = new Mesh(new BoxGeometry(0.08, 0.5, 0.08), body);
    post.position.y = 0.45;
    const printed = texture(256, 160, (context) => {
        context.fillStyle = TOKENS.well;
        context.fillRect(0, 0, 256, 160);
        context.fillStyle = TOKENS.btc;
        context.fillRect(28, 40, 44, 14);
        context.fillStyle = TOKENS.ink;
        context.fillRect(84, 40, 144, 14);
        context.fillRect(28, 74, 200, 14);
        context.fillRect(28, 108, 120, 14);
    });
    const plaqueInk = new MeshStandardMaterial({ map: printed, emissive: WHITE, emissiveMap: printed, roughness: 0.5 });
    const board = new Mesh(new BoxGeometry(1, 0.62, 0.05), [body, body, body, body, plaqueInk, body]);
    board.position.set(0, 0.95, 0);
    board.rotation.x = -0.2;
    plaque.add(podium, post, board);
    scene.add(castsAndCatches(plaque));

    const links = [
        [SAFE_X + 0.65, CASE_X - CASE_W / 2 - 0.1],
        [CASE_X + CASE_W / 2 + 0.1, PLAQUE_X - 0.6],
    ].map(([from = 0, to = 0]) => {
        const light = lamp(KIT.warm, 0.5);
        const line = new Mesh(new BoxGeometry(to - from - 0.16, 0.012, 0.05), light);
        line.position.set((from + to) / 2 - 0.08, top + 0.006, 0.75);
        const tip = new Mesh(new ConeGeometry(0.1, 0.2, 3), light);
        tip.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
        tip.scale.set(1, 1, 0.08);
        tip.position.set(to - 0.1, top + 0.006, 0.75);
        scene.add(line, tip);
        return light;
    });

    const anchors = {
        private: new Vector3(SAFE_X, top + 1.4, 0),
        public: new Vector3(CASE_X, top + CASE_H + 0.2, 0),
        address: new Vector3(PLAQUE_X, top + 1.45, 0),
    };
    const parts = { private: [safe], public: [keyCase], address: [plaque] };

    let input = first;
    let open = 0;
    let room = 0;
    function set(next: VaultInput): void {
        input = next;
    }

    const aim = new Vector3(0, top + 0.6, 0);
    const direction = new Vector3();
    const outline = [-1, 1].flatMap((side) => [
        new Vector3(side * 3.25, 0, 1.2),
        new Vector3(side * 3.25, 0, -1.2),
        new Vector3(side * 2.6, top + 1.4, 0.5),
    ]);

    function frame(frame: Frame): void {
        const onChain = input.state === 'shown' || input.state === 'revealed';
        const known = input.state !== 'empty';
        open = frame.still ? (onChain ? 1 : 0) : approach(open, onChain ? 1 : 0, 2.2, frame.delta);
        const rolled = open * (CASE_H - 0.3);
        const housingFloor = CASE_H - 0.24;
        slats.forEach((slat, i) => {
            const y = 0.16 + (i + 0.5) * SLAT_H + rolled;
            slat.position.set(0, y, CASE_D / 2 + 0.02);
            slat.visible = y + SLAT_H / 2 <= housingFloor + 0.01;
        });
        publicKey.rotation.y = frame.still ? 0.5 : frame.seconds * 0.6;

        const picked = page ? input.focus : null;
        const glow = (part: string, rest: number) => (picked === part ? rest * 1.6 + 0.3 : rest);
        keyInk.emissiveIntensity = known ? glow('public', 0.4 + open * 1.4) : 0.05;
        caseLamp.emissiveIntensity = onChain ? glow('public', 1.6) : 0.1;
        safeLamp.emissiveIntensity = glow('private', 1);
        plaqueInk.emissiveIntensity = known ? glow('address', 0.75) : 0.25;
        const [toPublic, toAddress] = links;
        if (toPublic) toPublic.emissiveIntensity = known ? 1 : 0.25;
        if (toAddress) toAddress.emissiveIntensity = known ? 1 : 0.25;

        const wantedRoom = page ? (input.room ?? 0) : 0;
        room = frame.still ? wantedRoom : approach(room, wantedRoom, 6, frame.delta);
        const swing = 0.2 + frame.turn + frame.pointer.x * 0.22 + (page ? 0 : Math.sin(frame.seconds * 0.15) * 0.1);
        const rise = MathUtils.clamp(0.32 - frame.pointer.y * 0.08, 0.1, 1);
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
            printed.dispose();
            disposeTree(scene);
        },
    };
}
