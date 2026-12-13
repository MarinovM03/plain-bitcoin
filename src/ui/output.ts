import type { MachineId } from '../hero/bus.ts';
import type { ToolId } from '../tools/index.ts';
import { PICTURE, SHARE, TOOL_PAGE } from './copy.ts';
import { html, type SafeHtml } from './html.ts';

export const EMPTY_FIGURE = '—';

export function resultBlock(options: { id: string; label: string; empty: string }): SafeHtml {
    return html`<section class="result" aria-labelledby="${options.id}-label">
    <p id="${options.id}-label" class="result__label">${options.label}</p>
    <p id="${options.id}-figure" class="result__figure" aria-hidden="true">${EMPTY_FIGURE}</p>
    <p id="${options.id}" class="result__sentence"><span class="result__empty">${options.empty}</span></p>
    <p id="${options.id}-detail" class="result__detail"></p>
    <p id="${options.id}-status" class="visually-hidden" aria-live="polite"></p>
</section>`;
}

/** The empty box a machine's scene is drawn into; hidden from screen readers until the scene is live. */
export function sceneBox(machine: MachineId): SafeHtml {
    return html`<div class="machine__stage" data-machine="${machine}" aria-hidden="true"></div>`;
}

/**
 * A tool's picture: a flat drawing of the answer on an opaque plate, and a caption in words.
 * A titled picture is the one the postcard carries, and says so.
 */
export function pictureFrame(caption: string, head?: { title: string; key?: SafeHtml }, after?: SafeHtml): SafeHtml {
    const top = head
        ? html`<div class="picture__head">
        <h2 class="picture__title">${head.title}</h2>
        <p class="picture__tag">${PICTURE.onCard}</p>
        ${head.key ?? ''}
    </div>`
        : '';
    return html`<div class="picture${head ? ' picture--titled' : ''}">
    ${top}
    <div id="picture-plot" class="picture__plot"></div>
    <div class="picture__foot">
        <p id="picture-caption" class="picture__caption">${caption}</p>
    </div>
    ${after ?? ''}
</div>`;
}

const SEARCH_MARK = html`<svg class="button__mark" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="8.5" cy="8.5" r="5.25"/><path d="M12.5 12.5 17 17"/></svg>`;

/** A deliberate lookup on a public API: the same outlined button wherever an address is sent. */
export function lookupButton(id: string, label: string): SafeHtml {
    return html`<button id="${id}" class="button button--lookup" type="button" disabled>${SEARCH_MARK}<span class="button__label">${label}</span></button>`;
}

const INFO_MARK = html`<svg class="info__mark" viewBox="0 0 22 22" aria-hidden="true" focusable="false"><circle class="info__ring" cx="11" cy="11" r="10"/><circle class="info__glyph" cx="11" cy="6.75" r="1.4"/><rect class="info__glyph" x="9.75" y="9.5" width="2.5" height="7.5" rx="1.25"/></svg>`;

/** The same closed panel on every tool; its lines arrive with the page's own code. */
export function infoPanel(id: ToolId): SafeHtml {
    return html`<details class="info">
    <summary class="info__toggle">${INFO_MARK}${TOOL_PAGE.info}</summary>
    <div class="info__body" data-info="${id}"></div>
</details>`;
}

export function moreOptions(label: string, body: SafeHtml): SafeHtml {
    return html`<details class="more" open>
    <summary class="more__toggle">${label}</summary>
    <div class="more__body">${body}</div>
</details>`;
}

export function shareBar(): SafeHtml {
    return html`<div class="share-bar" role="group" aria-label="${SHARE.label}">
    <button class="button button--primary share-bar__print" type="button" data-share="print" disabled>${SHARE.print}</button>
    <button class="button" type="button" data-share="download" disabled>${SHARE.download}</button>
    <a class="button share-bar__post" href="https://x.com/intent/post" data-share-post target="_blank" rel="noopener noreferrer" aria-disabled="true" tabindex="-1">${SHARE.post} <span aria-hidden="true">↗</span></a>
</div>`;
}

export function shareSection(extra: SafeHtml | '' = ''): SafeHtml {
    return html`<div class="share">
    <p class="share__title">${SHARE.title} <span class="share__tag">${SHARE.titleTag}</span></p>
    ${shareBar()}
    <p class="share__note">${SHARE.madeHere}</p>
    ${extra}
</div>`;
}

export function sourceLine(privacy: string, text: string = TOOL_PAGE.sourcePending): SafeHtml {
    return html`<div class="tool__source">
    <p id="tool-source" class="source-line">${text}</p>
    <p class="privacy-line">${privacy}</p>
</div>`;
}

export function noteLine(text: string): SafeHtml {
    return html`<p class="note-line">${text}</p>`;
}
