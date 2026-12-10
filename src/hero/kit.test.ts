import { Box3, BoxGeometry, DirectionalLight, InstancedMesh, Matrix4, MeshBasicMaterial, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DIORAMA_TONE, lightRig, plinth, setInstance, setShadowLevel, shadowLevelFor } from './kit.ts';

function keyLight(scene: Scene): DirectionalLight {
    const key = scene.children.find(
        (child): child is DirectionalLight => child instanceof DirectionalLight && child.userData.kitShadow === true,
    );
    if (!key) throw new Error('no key light');
    return key;
}

describe('plinth', () => {
    it('stays inside its footprint and reports where its top face is', () => {
        const stand = plinth(6, 4, 0.35);
        const box = new Box3().setFromObject(stand.group);
        expect(box.max.x - box.min.x).toBeCloseTo(6.08, 1);
        expect(box.max.z - box.min.z).toBeLessThanOrEqual(4.2);
        expect(box.min.y).toBeCloseTo(-0.04, 2);
        expect(stand.top).toBeGreaterThanOrEqual(box.max.y - 0.001);
        expect(stand.top - box.max.y).toBeLessThan(0.05);
    });
});

describe('light rig', () => {
    it('casts soft shadows over the given span and asks for filmic tone mapping', () => {
        const scene = new Scene();
        lightRig(scene, 5, 2);
        const key = keyLight(scene);
        expect(key.castShadow).toBe(true);
        expect(key.shadow.mapSize.x).toBe(1024);
        expect(key.shadow.camera.left).toBe(-5);
        expect(key.shadow.camera.top).toBe(5);
        expect(scene.userData.toneMapping).toBe(DIORAMA_TONE);
    });

    it('steps shadows down to hard ones and then off', () => {
        const scene = new Scene();
        lightRig(scene, 5, 2);
        const key = keyLight(scene);
        setShadowLevel(scene, 1);
        expect(key.castShadow).toBe(true);
        expect(key.shadow.mapSize.x).toBe(512);
        setShadowLevel(scene, 0);
        expect(key.castShadow).toBe(false);
    });

    it('leaves lights the kit did not make alone', () => {
        const scene = new Scene();
        const own = new DirectionalLight();
        own.castShadow = true;
        scene.add(own);
        lightRig(scene, 5, 0);
        expect(own.castShadow).toBe(true);
    });
});

describe('shadowLevelFor', () => {
    it('starts soft on a mouse and hard on touch', () => {
        expect(shadowLevelFor(0, false)).toBe(2);
        expect(shadowLevelFor(0, true)).toBe(1);
    });

    it('gives shadows up as the stage drops quality steps', () => {
        expect(shadowLevelFor(1, false)).toBe(2);
        expect(shadowLevelFor(2, false)).toBe(1);
        expect(shadowLevelFor(3, false)).toBe(0);
        expect(shadowLevelFor(2, true)).toBe(0);
        expect(shadowLevelFor(9, true)).toBe(0);
    });
});

describe('setInstance', () => {
    it('places a copy and hides it at scale zero without a broken matrix', () => {
        const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 2);
        setInstance(mesh, 0, new Vector3(1, 2, 3), 0.5);
        setInstance(mesh, 1, new Vector3(0, 0, 0), 0);
        const matrix = new Matrix4();
        mesh.getMatrixAt(0, matrix);
        expect(new Vector3().setFromMatrixPosition(matrix).toArray()).toEqual([1, 2, 3]);
        mesh.getMatrixAt(1, matrix);
        expect(matrix.determinant()).not.toBe(0);
    });
});
