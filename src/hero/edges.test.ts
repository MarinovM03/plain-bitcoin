import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { type Box, spreadOf, widen } from './edges.ts';

const DESKTOP: Box = { left: 862, right: 1622, bottom: 900, width: 760, height: 848 };
const PHONE: Box = { left: 0, right: 390, bottom: 340, width: 390, height: 236 };

describe('spreadOf', () => {
    it('runs to the right edge of the screen and stays clear of the text on the left', () => {
        const spread = spreadOf(DESKTOP, 1884, 900);
        expect(spread.left + spread.width).toBe(1884);
        expect(spread.left).toBeLessThan(DESKTOP.left);
        expect(DESKTOP.left - spread.left).toBeLessThan(24);
        expect(spread.fadeLeft).toBeGreaterThan(0);
        expect(spread.fadeBottom).toBe(0);
    });

    it('fills the width of a phone and fades only into the page below', () => {
        const spread = spreadOf(PHONE, 390, 844);
        expect(spread).toMatchObject({ left: 0, width: 390, fadeLeft: 0 });
        expect(spread.fadeBottom).toBeGreaterThan(0);
    });
});

describe('widen', () => {
    it('keeps every point of the scene on the same pixel', () => {
        const camera = new PerspectiveCamera(30, DESKTOP.width / DESKTOP.height, 0.1, 80);
        camera.position.set(2, 3, 9);
        camera.lookAt(0, 0, 0);
        camera.updateMatrixWorld();
        const spread = spreadOf(DESKTOP, 1884, 900);
        for (const point of [new Vector3(0, 0, 0), new Vector3(3, 1, -2), new Vector3(-2, 0.5, 1)]) {
            const before = point.clone().project(camera);
            const wide = camera.clone();
            wide.projectionMatrix.premultiply(widen(DESKTOP, spread, new Matrix4()));
            const after = point.clone().project(wide);
            const pixelBefore = DESKTOP.left + ((before.x + 1) / 2) * DESKTOP.width;
            const pixelAfter = spread.left + ((after.x + 1) / 2) * spread.width;
            expect(pixelAfter).toBeCloseTo(pixelBefore, 6);
            expect(after.y).toBeCloseTo(before.y, 9);
        }
    });
});
