import { CanvasTexture, SRGBColorSpace } from 'three';

/** A small drawing, usually figures, as a texture for a drum, a dial or a readout. */
export function texture(
    width: number,
    height: number,
    paint: (context: CanvasRenderingContext2D) => void,
): CanvasTexture {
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
