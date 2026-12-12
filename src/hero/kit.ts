import {
    ACESFilmicToneMapping,
    BoxGeometry,
    CircleGeometry,
    Color,
    CylinderGeometry,
    DirectionalLight,
    ExtrudeGeometry,
    Group,
    HemisphereLight,
    type InstancedMesh,
    Mesh,
    MeshStandardMaterial,
    Object3D,
    PlaneGeometry,
    type Scene,
    Shape,
    TorusGeometry,
    type Vector3,
} from 'three';
import { TOKENS } from '../styles/tokens.ts';

/** 0 draws no shadows, 1 hard small ones, 2 soft full-size ones. */
export type ShadowLevel = 0 | 1 | 2;

const SHADOW_SIZES: Record<ShadowLevel, number> = { 0: 0, 1: 512, 2: 1024 };

/** Every diorama is drawn with filmic tone mapping; the older scenes keep the stage's neutral one. */
export const DIORAMA_TONE = ACESFilmicToneMapping;
export const DIORAMA_EXPOSURE = 1.25;

const PLINTH_EDGE = 0.04;

export const KIT = {
    body: new Color(TOKENS.well),
    top: new Color(TOKENS.edge),
    metal: new Color(TOKENS.edge).multiplyScalar(1.75),
    dark: new Color(TOKENS.well),
    orange: new Color(TOKENS.btc),
    warm: new Color(TOKENS.inkWarm),
    cool: new Color(TOKENS.inkCool),
};

export function matte(color: Color, roughness = 0.6, metalness = 0.1): MeshStandardMaterial {
    return new MeshStandardMaterial({ color, roughness, metalness });
}

export function metal(): MeshStandardMaterial {
    return matte(KIT.metal, 0.45, 0.3);
}

/** A part that gives off its own light, like an LED or a lit edge. */
export function lamp(color: Color, intensity = 2): MeshStandardMaterial {
    return new MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
}

export function castsAndCatches<T extends Object3D>(object: T): T {
    object.traverse((child) => {
        if (child instanceof Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });
    return object;
}

function roundedRect(width: number, depth: number, radius: number): Shape {
    const x = width / 2;
    const z = depth / 2;
    const shape = new Shape();
    shape.moveTo(-x + radius, -z);
    shape.lineTo(x - radius, -z);
    shape.quadraticCurveTo(x, -z, x, -z + radius);
    shape.lineTo(x, z - radius);
    shape.quadraticCurveTo(x, z, x - radius, z);
    shape.lineTo(-x + radius, z);
    shape.quadraticCurveTo(-x, z, -x, z - radius);
    shape.lineTo(-x, -z + radius);
    shape.quadraticCurveTo(-x, -z, -x + radius, -z);
    return shape;
}

export interface Plinth {
    group: Group;
    /** Height of the stand's top face, where the machine's parts are set down. */
    top: number;
}

/** The rounded stand every diorama sits on, with a thin orange line along its front. */
export function plinth(width: number, depth: number, height = 0.35): Plinth {
    const geometry = new ExtrudeGeometry(roundedRect(width, depth, Math.min(0.35, width / 4, depth / 4)), {
        depth: height,
        bevelEnabled: true,
        bevelThickness: PLINTH_EDGE,
        bevelSize: PLINTH_EDGE,
        bevelSegments: 3,
        curveSegments: 10,
    });
    geometry.rotateX(-Math.PI / 2);
    const group = new Group();
    const body = new Mesh(geometry, matte(KIT.body, 0.7, 0.15));
    body.receiveShadow = true;
    const top = height + PLINTH_EDGE;
    const face = new Mesh(new PlaneGeometry(width - 0.3, depth - 0.3), matte(KIT.top, 0.85, 0.05));
    face.rotation.x = -Math.PI / 2;
    face.position.y = top + 0.005;
    face.receiveShadow = true;
    const line = new Mesh(new BoxGeometry(width - 0.5, 0.03, 0.03), lamp(KIT.orange, 1.4));
    line.position.set(0, height * 0.55, depth / 2 + PLINTH_EDGE + 0.005);
    group.add(body, face, line);
    return { group, top: top + 0.01 };
}

/** The same stand as a disc, for a machine that turns: its orange line runs all the way round. */
export function roundPlinth(radius: number, height = 0.35): Plinth {
    const top = height + PLINTH_EDGE;
    const group = new Group();
    const side = matte(KIT.body, 0.7, 0.15);
    const body = new Mesh(new CylinderGeometry(radius, radius, height, 96), side);
    body.position.y = height / 2;
    const edge = new Mesh(new CylinderGeometry(radius - PLINTH_EDGE, radius, PLINTH_EDGE, 96), side);
    edge.position.y = height + PLINTH_EDGE / 2;
    const face = new Mesh(new CircleGeometry(radius - 0.12, 96), matte(KIT.top, 0.85, 0.05));
    face.rotation.x = -Math.PI / 2;
    face.position.y = top + 0.005;
    for (const mesh of [body, edge, face]) mesh.receiveShadow = true;
    const line = new Mesh(new TorusGeometry(radius + 0.005, 0.016, 6, 128), lamp(KIT.orange, 0.9));
    line.rotation.x = Math.PI / 2;
    line.position.y = height * 0.55;
    group.add(body, edge, face, line);
    return { group, top: top + 0.01 };
}

/**
 * The same three lights for every diorama: a cool sky and warm ground fill, a warm key from the front right that
 * casts the shadows, and a cool rim from behind. `span` is the half width the key's shadows must cover.
 */
export function lightRig(scene: Scene, span: number, level: ShadowLevel): DirectionalLight {
    scene.add(new HemisphereLight(KIT.cool.clone().lerp(KIT.warm, 0.5), new Color(0x2a1606), 1.5));
    const key = new DirectionalLight(KIT.warm, 2.6);
    key.position.set(span * 0.7, span * 1.4, span * 0.9);
    key.shadow.camera.left = -span;
    key.shadow.camera.right = span;
    key.shadow.camera.top = span;
    key.shadow.camera.bottom = -span;
    key.shadow.camera.far = span * 5;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    key.userData.kitShadow = true;
    const rim = new DirectionalLight(KIT.cool, 1.1);
    rim.position.set(-span, span * 0.7, -span);
    scene.add(key, rim);
    scene.userData.toneMapping = DIORAMA_TONE;
    scene.userData.exposure = DIORAMA_EXPOSURE;
    setShadowLevel(scene, level);
    return key;
}

/** Changes the shadows of every kit light in the scene; a new size drops the old map so it is drawn afresh. */
export function setShadowLevel(scene: Scene, level: ShadowLevel): void {
    const size = SHADOW_SIZES[level];
    scene.traverse((child) => {
        if (!(child instanceof DirectionalLight) || child.userData.kitShadow !== true) return;
        child.castShadow = level > 0;
        if (level === 0 || child.shadow.mapSize.x === size) return;
        child.shadow.map?.dispose();
        child.shadow.map = null;
        child.shadow.mapSize.set(size, size);
    });
}

/** Soft shadows on a fine pointer, hard ones on touch; each slower quality step gives up a little more. */
export function shadowLevelFor(step: number, coarse: boolean): ShadowLevel {
    const start: ShadowLevel = coarse ? 1 : 2;
    return Math.max(0, start - Math.max(0, step - 1)) as ShadowLevel;
}

const place = new Object3D();

/** Puts one copy of an instanced part at a spot; a scale of zero hides it. */
export function setInstance(mesh: InstancedMesh, index: number, at: Vector3, scale: number, turn = 0): void {
    place.position.copy(at);
    place.rotation.set(0, turn, 0);
    place.scale.setScalar(Math.max(scale, 0.0001));
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
}
