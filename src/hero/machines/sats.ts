import {
    BoxGeometry,
    CanvasTexture,
    Color,
    CylinderGeometry,
    Group,
    InstancedMesh,
    MathUtils,
    Matrix4,
    Mesh,
    MeshStandardMaterial,
    type Object3D,
    PerspectiveCamera,
    PlaneGeometry,
    Scene,
    SRGBColorSpace,
    Vector3,
} from 'three';
import { TOKENS } from '../../styles/tokens.ts';
import { GRID_DOTS, satsScale } from '../../util/sats-scale.ts';
import type { SatsInput } from '../bus.ts';
import { disposeTree, ORANGE, WHITE } from '../glow.ts';
import { castsAndCatches, KIT, lamp, lightRig, matte, plinth } from '../kit.ts';
import { approach, type Frame, frameOutline, type Machine } from '../machine.ts';

/** One drum per digit: the largest amount, 21 million BTC, has 8 whole digits and 8 after the point. */
const SAT_DRUMS = 16;
const MONEY_DRUMS = 16;
const RADIUS = 0.42;
const FACE = 2 * RADIUS * Math.tan(Math.PI / 10);
const PITCH = 0.3;
const STEP = (Math.PI * 2) / 10;

const WIDTH = 5;
const HEIGHT = 3.45;
const DEPTH = 1.45;
const WALL = 0.14;
const FRONT = -0.7;
const ROW_WIDTH = WIDTH - WALL * 2 - 0.2;
/** The two windows sit far enough apart for each one's label to fit on the plate above it. */
const SATS_ROW = 2.74;
const MONEY_ROW = 1.58;
/** Keeps a label's dot, which is all a phone shows, off the digits below it. */
const LABEL_GAP = 0.06;

const ACROSS = 10;
const DEEP = 5;
const TALL = GRID_DOTS / (ACROSS * DEEP);
const COIN = 0.2;
const THICK = 0.06;
const SPACING = 0.44;
const TRAY_TOP = 0.07;
/** Coins still in the air behind the one landing. */
const FALLING = 16;

type Look = 'sats' | 'coin' | 'money';

const LOOKS: Record<Look, { ink: string; face: string }> = {
    sats: { ink: TOKENS.ink, face: TOKENS.well },
    coin: { ink: TOKENS.void, face: TOKENS.btc },
    money: { ink: TOKENS.void, face: TOKENS.inkCool },
};

function texture(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (context) {
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        paint(context);
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    return map;
}

/** The ten digits lying on their side along the strip, so they stand upright once it is wrapped round a drum. */
function strip(look: Look): CanvasTexture {
    return texture(1200, 112, (context) => {
        context.fillStyle = LOOKS[look].face;
        context.fillRect(0, 0, 1200, 112);
        context.fillStyle = LOOKS[look].ink;
        context.font = `500 92px ${TOKENS.fontMono}`;
        for (let digit = 0; digit <= 10; digit += 1) {
            context.save();
            context.translate(digit * 120, 56);
            context.rotate(-Math.PI / 2);
            context.fillText(String(digit % 10), 0, 4);
            context.restore();
        }
    });
}

function glyph(text: string, size: number): CanvasTexture {
    return texture(112, 120, (context) => {
        context.fillStyle = TOKENS.ink;
        context.font = `500 ${size}px ${TOKENS.fontMono}`;
        context.fillText(text, 56, 64);
    });
}

interface Drum {
    mesh: Mesh<CylinderGeometry, MeshStandardMaterial>;
    angle: number;
    goal: number;
}

/** Where each coin lies: the front row fills first, from the middle out, one tower at a time. */
function coinSpots(): Vector3[] {
    const columns = Array.from({ length: ACROSS }, (_, index) => index - (ACROSS - 1) / 2).sort(
        (a, b) => Math.abs(a) - Math.abs(b),
    );
    return Array.from({ length: GRID_DOTS }, (_, index) => {
        const tower = Math.floor(index / TALL);
        return new Vector3(
            (columns[tower % ACROSS] ?? 0) * SPACING,
            TRAY_TOP + (index % TALL) * THICK,
            1.75 - Math.floor(tower / ACROSS) * SPACING,
        );
    });
}

/**
 * A coin counter. Its top window is the amount in bitcoin written out in full, whole coins on orange drums and the
 * eight digits that are sats after the point; the window under it is the same amount in money. In front of it is
 * the amount as a stack of up to 1,000 coins, each worth a round number of sats.
 */
export function createSats(first: SatsInput, page: boolean): Machine<SatsInput> {
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 80);
    lightRig(scene, 3.6, 2);
    const stand = plinth(WIDTH + 0.8, 4.9);
    const top = stand.top;
    const machine = new Group();
    machine.position.y = top;
    scene.add(stand.group, machine);

    const shell = matte(KIT.metal.clone().multiplyScalar(1.9), 0.5, 0.25);
    const inside = matte(KIT.dark.clone().multiplyScalar(0.4), 0.9, 0);
    function box(width: number, height: number, depth: number, x: number, y: number, z: number, material = shell) {
        const mesh = castsAndCatches(new Mesh(new BoxGeometry(width, height, depth), material));
        mesh.position.set(x, y, z);
        machine.add(mesh);
        return mesh;
    }
    const middle = FRONT - DEPTH / 2;
    box(WALL, HEIGHT, DEPTH, -(WIDTH - WALL) / 2, HEIGHT / 2, middle);
    box(WALL, HEIGHT, DEPTH, (WIDTH - WALL) / 2, HEIGHT / 2, middle);
    box(WIDTH, WALL, DEPTH, 0, HEIGHT + WALL / 2, middle);
    box(WIDTH, HEIGHT, 0.06, 0, HEIGHT / 2, FRONT - DEPTH + 0.03);
    // The drums bulge through this sheet, which hides the two rows from each other: they overlap behind it.
    box(WIDTH - WALL * 2, HEIGHT, 0.01, 0, HEIGHT / 2, FRONT - 0.075, inside);
    const bars = [0, 1, 2].map(() => box(WIDTH - WALL * 2, 1, 0.08, 0, 0, FRONT - 0.04));
    const crown = new Mesh(new BoxGeometry(WIDTH - 0.3, 0.03, 0.03), lamp(KIT.orange, 0.9));
    crown.position.set(0, HEIGHT + WALL / 2, FRONT + 0.01);
    machine.add(crown);

    const satsMap = strip('sats');
    const coinMap = strip('coin');
    const moneyMap = strip('money');
    const faced = (map: CanvasTexture) =>
        new MeshStandardMaterial({ map, emissive: WHITE, emissiveMap: map, roughness: 0.5, metalness: 0.05 });
    const faces: Record<Look, MeshStandardMaterial> = {
        sats: faced(satsMap),
        coin: faced(coinMap),
        money: faced(moneyMap),
    };
    const drumGeometry = new CylinderGeometry(RADIUS, RADIUS, PITCH * 0.88, 40, 1, true);
    drumGeometry.rotateZ(-Math.PI / 2);

    const satsRow = new Group();
    const moneyRow = new Group();
    machine.add(satsRow, moneyRow);
    function drums(count: number, row: Group, look: Look): Drum[] {
        return Array.from({ length: count }, () => {
            const mesh = new Mesh(drumGeometry, faces[look]);
            row.add(mesh);
            return { mesh, angle: 0, goal: 0 };
        });
    }
    const satDrums = drums(SAT_DRUMS, satsRow, 'sats');
    const moneyDrums = drums(MONEY_DRUMS, moneyRow, 'money');

    const printed = (map: CanvasTexture, colour: Color) =>
        new MeshStandardMaterial({
            color: 0x000000,
            alphaMap: map,
            transparent: true,
            emissive: colour,
            emissiveIntensity: 1.2,
        });
    const pointMap = glyph('.', 190);
    const point = new Mesh(new PlaneGeometry(PITCH * 0.5, FACE), printed(pointMap, new Color(ORANGE)));
    const cents = new Mesh(point.geometry, point.material);
    let symbolMap = glyph(first.symbol, 92);
    const symbol = new Mesh(new PlaneGeometry(PITCH * 0.92, FACE), printed(symbolMap, KIT.cool));
    satsRow.add(point);
    moneyRow.add(cents, symbol);

    const tray = box(ACROSS * SPACING + 0.2, TRAY_TOP, DEEP * SPACING + 0.2, 0, TRAY_TOP / 2, 0.87);
    const gold = matte(KIT.orange, 0.42, 0.2);
    gold.emissive.copy(KIT.orange);
    const coins = new InstancedMesh(new CylinderGeometry(COIN * 0.97, COIN, THICK, 20), gold, GRID_DOTS);
    // Every other coin is a shade darker, so a tower reads as coins and not as a post.
    const shade = new Color();
    for (let index = 0; index < GRID_DOTS; index += 1) coins.setColorAt(index, shade.setScalar(index % 2 ? 0.72 : 1));
    castsAndCatches(coins);
    coins.frustumCulled = false;
    machine.add(coins);
    const spots = coinSpots();

    const anchors = {
        coins: new Vector3(-SPACING / 2, top, 1.75),
        bitcoin: new Vector3(-WIDTH / 2 + 0.75, top, FRONT),
        money: new Vector3(-WIDTH / 2 + 0.75, top, FRONT),
    };
    const parts: Record<'coins' | 'bitcoin' | 'money', Object3D[]> = {
        coins: [coins, tray],
        bitcoin: satDrums.map((drum) => drum.mesh),
        money: moneyDrums.map((drum) => drum.mesh),
    };

    let input = first;
    let target = 0;
    let landed = 0;
    let drawn = '';
    let room = 0;

    /** Turns the drums to their digits, right-aligned, and fits the row to the window; answers its drum height. */
    function setRow(list: Drum[], digits: string, decimals: number, row: Group, most: number): number {
        const used = Math.max(decimals + 1, digits.length);
        const padded = digits.padStart(used, '0');
        const isMoney = row === moneyRow;
        const lead = isMoney ? PITCH : 0;
        const width = lead + used * PITCH + PITCH * 0.4;
        const whole = used - decimals;
        const x = (index: number) => -width / 2 + lead + (index + 0.5) * PITCH + (index >= whole ? PITCH * 0.4 : 0);
        list.forEach((item, index) => {
            const at = index - (list.length - used);
            item.mesh.visible = at >= 0;
            if (at < 0) return;
            const digit = Number(padded[at] ?? 0);
            const turns = Math.round((item.goal - digit * STEP) / (Math.PI * 2));
            item.goal = digit * STEP + turns * Math.PI * 2;
            item.mesh.position.x = x(at);
            if (!isMoney) item.mesh.material = at < whole ? faces.coin : faces.sats;
        });
        const scale = Math.min(most, ROW_WIDTH / width);
        (isMoney ? cents : point).position.set(x(whole) - PITCH * 0.7, FACE * 0.06, RADIUS * 1.02);
        if (isMoney) symbol.position.set(x(0) - PITCH, 0, RADIUS * 1.01);
        row.scale.setScalar(scale);
        row.position.z = FRONT - RADIUS * scale - 0.01;
        return FACE * scale;
    }

    function set(next: SatsInput): void {
        if (next.symbol !== input.symbol) {
            symbolMap.dispose();
            symbolMap = glyph(next.symbol, 92);
            symbol.material.alphaMap = symbolMap;
        }
        input = next;
        const sats = Math.max(0, Math.round(next.sats));
        const scale = satsScale(sats);
        target = scale.filled + scale.partial;
        const satsTall = setRow(satDrums, String(sats), 8, satsRow, 1.6);
        moneyRow.visible = next.money !== null && sats > 0;
        const moneyTall = setRow(moneyDrums, String(Math.round((next.money ?? 0) * 100)), 2, moneyRow, 1.25);
        anchors.bitcoin.y = top + SATS_ROW + satsTall / 2 + LABEL_GAP;
        anchors.money.y = top + MONEY_ROW + moneyTall / 2 + LABEL_GAP;
        satsRow.position.y = SATS_ROW;
        moneyRow.position.y = MONEY_ROW;
        // The plates between the windows close up to the drums, so no digit above or below the line shows.
        const edges: [number, number][] = [
            [0, MONEY_ROW - moneyTall / 2],
            [MONEY_ROW + moneyTall / 2, SATS_ROW - satsTall / 2],
            [SATS_ROW + satsTall / 2, HEIGHT],
        ];
        bars.forEach((bar, index) => {
            const [from, to] = edges[index] ?? [0, 0];
            bar.scale.y = to - from;
            bar.position.y = (from + to) / 2;
        });
        parts.bitcoin = satDrums.filter((drum) => drum.mesh.visible).map((drum) => drum.mesh);
        parts.money = moneyRow.visible ? moneyDrums.filter((drum) => drum.mesh.visible).map((drum) => drum.mesh) : [];
    }
    set(first);

    const matrix = new Matrix4();
    function placeCoins(): void {
        const key = `${landed}|${target}`;
        if (key === drawn) return;
        drawn = key;
        const showing = Math.min(GRID_DOTS, landed < target ? Math.min(target, landed + FALLING) : landed);
        const count = Math.ceil(showing - 1e-9);
        for (let index = 0; index < count; index += 1) {
            const spot = spots[index];
            if (!spot) continue;
            const thick = Math.max(0.05, Math.min(1, showing - index));
            const drop = Math.max(0, (index - landed) / FALLING) ** 2 * 1.5;
            matrix.makeScale(1, thick, 1);
            matrix.setPosition(spot.x, spot.y + (THICK * thick) / 2 + drop, spot.z);
            coins.setMatrixAt(index, matrix);
        }
        coins.count = count;
        anchors.coins.y = top + TRAY_TOP + Math.min(TALL, count) * THICK;
        coins.instanceMatrix.needsUpdate = true;
        coins.boundingSphere = null;
    }

    const aim = new Vector3();
    const direction = new Vector3();
    const x = (WIDTH + 0.8) / 2;
    const outline = [-1, 1].flatMap((side) => [
        new Vector3(side * x, 0, 2.5),
        new Vector3(side * x, 0, -2.5),
        new Vector3((side * WIDTH) / 2, top + HEIGHT + WALL, FRONT),
        new Vector3((side * WIDTH) / 2, top + HEIGHT + WALL, FRONT - DEPTH),
    ]);

    function frame(frame: Frame): void {
        for (const [index, item] of [...satDrums, ...moneyDrums].entries()) {
            const rate = 7 - (index % SAT_DRUMS) * 0.18;
            item.angle = frame.still ? item.goal : approach(item.angle, item.goal, rate, frame.delta);
            item.mesh.rotation.x = -item.angle;
        }
        landed = frame.still ? target : approach(landed, target, 4.5, frame.delta);
        if (Math.abs(landed - target) < 0.3) landed = target;
        placeCoins();

        const picked = page ? input.focus : null;
        gold.emissiveIntensity = picked === 'coins' ? 0.28 : 0.06;
        faces.sats.emissiveIntensity = picked === 'bitcoin' ? 0.75 : 0.35;
        faces.coin.emissiveIntensity = picked === 'bitcoin' ? 0.6 : 0.3;
        faces.money.emissiveIntensity = picked === 'money' ? 0.6 : 0.25;

        const wantedRoom = page ? (input.room ?? 0) : 0;
        room = frame.still ? wantedRoom : approach(room, wantedRoom, 6, frame.delta);
        const swing = 0.3 + frame.turn + frame.pointer.x * 0.22 + (page ? 0 : Math.sin(frame.seconds * 0.15) * 0.1);
        const lift = 0.44 - frame.pointer.y * 0.08;
        direction.set(Math.sin(swing) * Math.cos(lift), Math.sin(lift), Math.cos(swing) * Math.cos(lift));
        // A tall box has height to spare, so the machine is lifted off its middle; a wide one needs all of it.
        const wide = MathUtils.clamp((frame.aspect / (1 - room) - 0.8) / 0.7, 0, 1);
        aim.set(0, top + MathUtils.lerp(page ? 0.2 : 0.9, 1.2, wide), 0);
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
            for (const map of [satsMap, coinMap, moneyMap, pointMap, symbolMap]) map.dispose();
            disposeTree(scene);
            coins.dispose();
            for (const material of Object.values(faces)) material.dispose();
        },
    };
}
