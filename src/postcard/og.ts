import type { RouteId } from '../app/routes.ts';
import { HEIGHT_ANCHOR } from '../data/height.ts';
import { MAX_SUPPLY, supplyAt } from '../model/supply.ts';
import { OG_IMAGE, OG_PAGES, TOOLS } from '../ui/copy.ts';
import { canvasBlob, renderPostcard } from './render.ts';
import type { Postcard, Signature } from './types.ts';

const SUPPLY: Signature = {
    kind: 'supply',
    issued: supplyAt(HEIGHT_ANCHOR.height).issued,
    max: MAX_SUPPLY,
    undated: true,
};

function signatureFor(route: RouteId): Signature {
    return route === 'home' ? SUPPLY : { kind: 'blank' };
}

function cardFor(route: RouteId): Postcard {
    if (route === 'home') {
        return {
            tool: 'home',
            route: '',
            kicker: OG_IMAGE.kicker,
            number: OG_IMAGE.number,
            line: OG_IMAGE.line,
            source: OG_IMAGE.source,
            signature: signatureFor(route),
            alt: OG_IMAGE.alt,
        };
    }
    const page = OG_PAGES[route];
    return {
        tool: route,
        route,
        kicker: `${OG_IMAGE.kicker} · ${TOOLS[route].name}`,
        number: page.number,
        line: page.line,
        source: OG_IMAGE.source,
        signature: signatureFor(route),
        alt: page.alt,
    };
}

/** The space beside the words, past the usual drawing's edges: a scene fades to black on its own. */
export const OG_PICTURE = { x: 722, y: 36, width: 470, height: 440 } as const;

/**
 * A page's link preview is a postcard too: printed at 1x, with no live numbers that would go stale. `picture` is a
 * shot of the page's own scene, for the pages that have one.
 */
export async function renderOgImage(site: string, route: RouteId = 'home', picture?: string): Promise<Blob> {
    const { canvas } = await renderPostcard(cardFor(route), 'wide', site, 1);
    const context = canvas.getContext('2d');
    if (picture && context) {
        const image = new Image();
        image.src = picture;
        await image.decode();
        // The scene sits on page black, which is darker than the card, so only the machine itself shows.
        context.globalCompositeOperation = 'lighten';
        context.drawImage(image, OG_PICTURE.x, OG_PICTURE.y, OG_PICTURE.width, OG_PICTURE.height);
    }
    return canvasBlob(canvas);
}
