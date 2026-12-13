import { Color, CylinderGeometry, InstancedMesh, Matrix4 } from 'three';
import { castsAndCatches, matte } from './kit.ts';

const shade = new Color();
const matrix = new Matrix4();

/** A pool of coins lying flat. Every other one is a shade darker, so a tower reads as coins and not as a post. */
export function coinPool(capacity: number, radius: number, thick: number, color: Color): InstancedMesh {
    const metal = matte(color, 0.42, 0.2);
    metal.emissive.copy(color);
    const coins = new InstancedMesh(new CylinderGeometry(radius * 0.97, radius, thick, 20), metal, capacity);
    for (let index = 0; index < capacity; index += 1) coins.setColorAt(index, shade.setScalar(index % 2 ? 0.72 : 1));
    castsAndCatches(coins);
    coins.frustumCulled = false;
    return coins;
}

/** Lays coin `index` with its underside at `y`; `part` below 1 is a thinner coin, for the last, unfinished one. */
export function layCoin(
    coins: InstancedMesh,
    index: number,
    x: number,
    y: number,
    z: number,
    thick: number,
    part = 1,
): void {
    const share = Math.max(0.05, Math.min(1, part));
    matrix.makeScale(1, share, 1);
    matrix.setPosition(x, y + (thick * share) / 2, z);
    coins.setMatrixAt(index, matrix);
}

/** Shows the first `count` coins and lets taps find them where they now lie. */
export function showCoins(coins: InstancedMesh, count: number): void {
    coins.count = count;
    coins.instanceMatrix.needsUpdate = true;
    coins.boundingSphere = null;
}
