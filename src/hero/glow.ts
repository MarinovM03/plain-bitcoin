import { type BufferGeometry, Color, type Material, type Object3D } from 'three';
import { TOKENS } from '../styles/tokens.ts';

export const ORANGE = new Color(TOKENS.btc);
export const WHITE = new Color(TOKENS.ink);

/** Frees every geometry and material under a scene. */
export function disposeTree(root: Object3D): void {
    root.traverse((node) => {
        const mesh = node as Object3D & { geometry?: BufferGeometry; material?: Material | Material[] };
        mesh.geometry?.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const material of materials) material.dispose();
    });
}

/** A fixed, seeded scatter, so every visit and every still frame shows the same arrangement. */
export function seeds(count: number, salt: number): Float32Array {
    const out = new Float32Array(count);
    let state = salt;
    for (let index = 0; index < count; index += 1) {
        state = Math.imul(state ^ (state >>> 15), 0x2c1b3c6d);
        state = Math.imul(state ^ (state >>> 12), 0x297a2d39);
        state ^= state >>> 15;
        out[index] = (state >>> 0) / 4294967296;
    }
    return out;
}
