import { BoxGeometry, InstancedMesh, MathUtils, Object3D, PerspectiveCamera, Scene, Vector3 } from 'three';
import type { ColumnsInput } from '../bus.ts';
import { disposeTree } from '../glow.ts';
import { castsAndCatches, KIT, lamp, lightRig, matte, plinth } from '../kit.ts';
import { approach, type Frame, frameOutline, type Machine } from '../machine.ts';

const MOST = 60;
const ROW = 6;
const TALLEST = 1.9;
const ROW_GAP = 0.42;
const MOST_YEARS = 40;

/** Picks at most `most` entries spread evenly over the plan, always keeping its first and last. */
function spread(count: number, most: number): number[] {
    if (count <= most) return Array.from({ length: count }, (_, i) => i);
    return Array.from({ length: most }, (_, i) => Math.round((i * (count - 1)) / (most - 1)));
}

/**
 * A buying plan as a row of columns, the chart stood up: the front row in blue is the cash put in by each date,
 * the back row in orange what the bitcoin bought by then was worth. A lit line on the floor marks each new year.
 */
export function createColumns(first: ColumnsInput, page: boolean): Machine<ColumnsInput> {
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 60);
    lightRig(scene, 3.6, 2);
    const stand = plinth(ROW + 0.9, ROW_GAP * 2 + 1);
    const top = stand.top;
    scene.add(stand.group);

    const unit = new BoxGeometry(1, 1, 1);
    const solid = (color: typeof KIT.cool, glow: number) => {
        const material = matte(color, 0.5, 0.1);
        material.emissive.copy(color);
        material.emissiveIntensity = glow;
        return material;
    };
    const cashInk = solid(KIT.cool.clone().multiplyScalar(0.85), 0.15);
    const worthInk = solid(KIT.orange, 0.2);
    const cash = castsAndCatches(new InstancedMesh(unit, cashInk, MOST));
    const worth = castsAndCatches(new InstancedMesh(unit, worthInk, MOST));
    const yearInk = lamp(KIT.warm, 0.6);
    const years = new InstancedMesh(unit, yearInk, MOST_YEARS);
    for (const mesh of [cash, worth, years]) mesh.frustumCulled = false;
    scene.add(cash, worth, years);

    const anchors = { worth: new Vector3(), cash: new Vector3(), year: new Vector3() };
    const parts = { worth: [worth], cash: [cash], year: [years] };
    const place = new Object3D();
    const cashHigh = new Float32Array(MOST);
    const worthHigh = new Float32Array(MOST);

    let input = first;
    let picks: number[] = [];
    let scale = 1;
    let room = 0;
    let pitch = 1;

    const xOf = (column: number) => (column - (picks.length - 1) / 2) * pitch;

    function set(next: ColumnsInput): void {
        input = next;
        picks = spread(Math.min(next.t.length, next.invested.length, next.worth.length), MOST);
        pitch = ROW / Math.max(1, picks.length);
        let most = 0;
        for (const i of picks) most = Math.max(most, next.invested[i] ?? 0, next.worth[i] ?? 0);
        scale = most > 0 ? TALLEST / most : 0;
        cash.count = picks.length;
        worth.count = picks.length;

        let lines = 0;
        let middle = picks.length / 2;
        let nearest = Number.POSITIVE_INFINITY;
        picks.forEach((i, column) => {
            const before = picks[column - 1];
            if (before === undefined || lines >= MOST_YEARS) return;
            const year = new Date(next.t[i] ?? 0).getUTCFullYear();
            if (year === new Date(next.t[before] ?? 0).getUTCFullYear()) return;
            const x = xOf(column) - pitch / 2;
            place.position.set(x, top + 0.006, 0);
            place.scale.set(0.025, 0.012, ROW_GAP * 2 + 0.5);
            place.updateMatrix();
            years.setMatrixAt(lines, place.matrix);
            lines += 1;
            const off = Math.abs(column - picks.length * 0.65);
            if (off < nearest) {
                nearest = off;
                middle = column;
            }
        });
        years.count = lines;
        years.instanceMatrix.needsUpdate = true;
        years.visible = lines > 0;
        anchors.year.set(xOf(middle) - pitch / 2, top + 0.12, ROW_GAP + 0.25);
    }
    set(first);

    function bar(mesh: InstancedMesh, column: number, height: number, z: number): void {
        place.position.set(xOf(column), top + height / 2, z);
        place.scale.set(pitch * 0.72, Math.max(height, 0.0001), 0.3);
        place.updateMatrix();
        mesh.setMatrixAt(column, place.matrix);
    }

    const aim = new Vector3(0, top + TALLEST * 0.4, 0);
    const direction = new Vector3();
    const outline = [-1, 1].flatMap((x) => [
        new Vector3(x * (ROW / 2 + 0.45), 0, ROW_GAP + 0.5),
        new Vector3(x * (ROW / 2 + 0.45), 0, -ROW_GAP - 0.5),
        new Vector3(x * (ROW / 2), top + TALLEST, -ROW_GAP / 2),
    ]);

    function frame(frame: Frame): void {
        const last = picks.length - 1;
        picks.forEach((i, column) => {
            const rate = 4 + (column / Math.max(1, last)) * 2;
            const wantCash = (input.invested[i] ?? 0) * scale;
            const wantWorth = (input.worth[i] ?? 0) * scale;
            cashHigh[column] = frame.still ? wantCash : approach(cashHigh[column] ?? 0, wantCash, rate, frame.delta);
            worthHigh[column] = frame.still
                ? wantWorth
                : approach(worthHigh[column] ?? 0, wantWorth, rate, frame.delta);
            bar(cash, column, cashHigh[column] ?? 0, ROW_GAP / 2);
            bar(worth, column, worthHigh[column] ?? 0, -ROW_GAP / 2);
        });
        cash.instanceMatrix.needsUpdate = true;
        worth.instanceMatrix.needsUpdate = true;
        cash.boundingSphere = null;
        worth.boundingSphere = null;
        const middle = Math.round(last * 0.35);
        anchors.cash.set(xOf(middle), top + (cashHigh[middle] ?? 0) + 0.08, ROW_GAP / 2);
        anchors.worth.set(xOf(last), top + (worthHigh[last] ?? 0) + 0.08, -ROW_GAP / 2);

        const picked = page ? input.focus : null;
        cashInk.emissiveIntensity = picked === 'cash' ? 0.6 : 0.15;
        worthInk.emissiveIntensity = picked === 'worth' ? 0.7 : 0.2;
        yearInk.emissiveIntensity = picked === 'year' ? 2 : 0.6;

        const wantedRoom = page ? (input.room ?? 0) : 0;
        room = frame.still ? wantedRoom : approach(room, wantedRoom, 6, frame.delta);
        const swing = 0.32 + frame.turn + frame.pointer.x * 0.2 + (page ? 0 : Math.sin(frame.seconds * 0.15) * 0.1);
        const rise = MathUtils.clamp(0.36 - frame.pointer.y * 0.08, 0.1, 0.9);
        direction.set(Math.sin(swing) * Math.cos(rise), Math.sin(rise), Math.cos(swing) * Math.cos(rise));
        frameOutline(camera, frame.aspect, room, outline, aim, direction, 0.92);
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
            cash.dispose();
            worth.dispose();
            years.dispose();
        },
    };
}
