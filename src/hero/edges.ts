import {
    Color,
    type Matrix4,
    Mesh,
    OrthographicCamera,
    PlaneGeometry,
    Scene,
    ShaderMaterial,
    type WebGLRenderer,
} from 'three';
import { TOKENS } from '../styles/tokens.ts';

export interface Box {
    left: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
}

export interface Spread {
    left: number;
    width: number;
    /** Lengths in CSS pixels over which the scene fades into the page, 0 for an edge that meets the screen's. */
    fadeLeft: number;
    fadeBottom: number;
}

/** Narrower than the smallest gap between a page's text and its scene, so a scene never runs under words. */
const REACH_PX = 20;
/** Scenes leave about this share of the box free at rest, so a fade this long only shows once they are zoomed. */
const FADE_SHARE = 0.05;
/** A box starting past this share of the screen has the page's text on its left. */
const BESIDE_SHARE = 0.25;

/** The strip of the screen a machine's page may draw in: out to the screen's edge wherever no words are in the way. */
export function spreadOf(box: Box, screenWidth: number, screenHeight: number): Spread {
    const beside = box.left > screenWidth * BESIDE_SHARE;
    const left = beside ? Math.round(box.left) - REACH_PX : Math.min(0, Math.round(box.left));
    const right = Math.max(screenWidth, Math.round(box.right));
    return {
        left,
        width: right - left,
        fadeLeft: beside ? REACH_PX + box.width * FADE_SHARE : 0,
        fadeBottom: Math.min(box.height * FADE_SHARE, Math.max(0, screenHeight - box.bottom)),
    };
}

/** Takes a projection framed for the box to one framed for the wider strip, leaving the scene where it was. */
export function widen(box: Box, spread: Spread, out: Matrix4): Matrix4 {
    const scale = box.width / spread.width;
    const shift = (2 * (box.left - spread.left) + box.width) / spread.width - 1;
    return out.set(scale, 0, 0, shift, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
}

/** Draws the page's black over the strip's soft edges. */
export function createFade(): (renderer: WebGLRenderer, spread: Spread, height: number) => void {
    const uniforms = {
        // Written straight to the canvas, so the colour stays in sRGB and matches the page exactly.
        uVoid: { value: new Color(TOKENS.void).convertLinearToSRGB() },
        uLeft: { value: 0 },
        uBottom: { value: 0 },
    };
    const material = new ShaderMaterial({
        uniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: /* glsl */ `
varying vec2 vAt;
uniform vec3 uVoid;
uniform float uLeft;
uniform float uBottom;
void main() {
    float left = uLeft > 0.0 ? smoothstep(0.0, uLeft, vAt.x) : 1.0;
    float bottom = uBottom > 0.0 ? smoothstep(0.0, uBottom, vAt.y) : 1.0;
    gl_FragColor = vec4(uVoid, 1.0 - left * bottom);
}
`,
    });
    const sheet = new Mesh(new PlaneGeometry(2, 2), material);
    sheet.frustumCulled = false;
    const scene = new Scene();
    scene.add(sheet);
    const camera = new OrthographicCamera();
    return (renderer, spread, height) => {
        if (spread.fadeLeft === 0 && spread.fadeBottom === 0) return;
        uniforms.uLeft.value = spread.fadeLeft / spread.width;
        uniforms.uBottom.value = spread.fadeBottom / height;
        renderer.render(scene, camera);
    };
}
