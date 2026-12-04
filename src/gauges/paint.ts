import { TABLE } from '../ui/copy-table.ts';
import type { Attrs, Build, Gauge, Mark, PictureTable } from './types.ts';

const SVG = 'http://www.w3.org/2000/svg';
/** The longest build in readout.css, label fade included; the build class comes off after it. */
const BUILD_MS = 720;

interface Painted {
    rebuild: string;
    svg: SVGSVGElement;
    body: SVGGElement;
    nodes: Map<string, SVGElement>;
    attrs: Map<string, Attrs>;
}

const painted = new WeakMap<HTMLElement, Painted>();

/** Inline styles go through CSSOM: the page's CSP forbids style attributes, but not script-set style properties. */
function setStyle(node: SVGElement, value: string): void {
    node.style.cssText = value;
}

function setAttrs(node: SVGElement, next: Attrs, previous: Attrs | undefined): void {
    for (const [name, value] of Object.entries(next)) {
        if (previous?.[name] === value) continue;
        if (name === 'style') setStyle(node, String(value));
        else node.setAttribute(name, String(value));
    }
    if (!previous) return;
    for (const name of Object.keys(previous)) {
        if (name in next) continue;
        if (name === 'style') setStyle(node, '');
        else node.removeAttribute(name);
    }
}

function create(mark: Mark): SVGElement {
    const node = document.createElementNS(SVG, mark.tag);
    setAttrs(node, mark.attrs, undefined);
    if (mark.text !== undefined) node.textContent = mark.text;
    return node;
}

function frameSvg(svg: SVGSVGElement, frame: Gauge): void {
    svg.setAttribute('viewBox', `0 0 ${frame.width} ${frame.height}`);
    svg.setAttribute('class', `gauge-svg ${frame.className}`.trim());
    if (frame.alt) {
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', frame.alt);
        svg.removeAttribute('aria-hidden');
    } else {
        svg.removeAttribute('role');
        svg.removeAttribute('aria-label');
        svg.setAttribute('aria-hidden', 'true');
    }
}

function rebuildAll(element: HTMLElement, frame: Gauge, build: Build): Painted {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('focusable', 'false');
    const body = document.createElementNS(SVG, 'g');
    body.setAttribute('class', 'gauge-body');
    svg.append(body);
    frameSvg(svg, frame);
    const nodes = new Map<string, SVGElement>();
    const attrs = new Map<string, Attrs>();
    for (const mark of frame.marks) {
        const node = create(mark);
        nodes.set(mark.key, node);
        attrs.set(mark.key, mark.attrs);
        body.append(node);
    }
    if (build !== 'none') {
        svg.classList.add('is-build', `is-build--${build}`);
        window.setTimeout(() => svg.classList.remove('is-build', `is-build--${build}`), BUILD_MS);
    }
    element.replaceChildren(svg);
    return { rebuild: frame.rebuild, svg, body, nodes, attrs };
}

/** Same structure: every mark keeps its element, so values glide on CSS transitions instead of being redrawn. */
function patch(state: Painted, frame: Gauge): void {
    frameSvg(state.svg, frame);
    const seen = new Set<string>();
    let cursor: ChildNode | null = state.body.firstChild;
    for (const mark of frame.marks) {
        seen.add(mark.key);
        let node = state.nodes.get(mark.key);
        if (node) {
            setAttrs(node, mark.attrs, state.attrs.get(mark.key));
            if (mark.text !== undefined && node.textContent !== mark.text) node.textContent = mark.text;
        } else {
            node = create(mark);
            state.nodes.set(mark.key, node);
        }
        state.attrs.set(mark.key, mark.attrs);
        if (node !== cursor) state.body.insertBefore(node, cursor);
        else cursor = cursor.nextSibling;
    }
    for (const [key, node] of state.nodes) {
        if (seen.has(key)) continue;
        node.remove();
        state.nodes.delete(key);
        state.attrs.delete(key);
    }
}

/**
 * Draws a readout into its element. The first paint shows the finished frame at once (arriving never animates);
 * a new structure plays its build; the same structure morphs in place. Reduced motion never builds.
 */
export function paintGauge(element: HTMLElement, frame: Gauge, reduced: boolean): void {
    const previous = painted.get(element);
    const fresh = !previous || previous.rebuild !== frame.rebuild || previous.svg.parentNode !== element;
    if (fresh) {
        const build: Build = reduced || !previous ? 'none' : frame.build;
        painted.set(element, rebuildAll(element, frame, build));
        return;
    }
    patch(previous, frame);
}

function cell(tag: 'th' | 'td', text: string, scope?: 'col' | 'row'): HTMLTableCellElement {
    const node = document.createElement(tag);
    if (scope) node.scope = scope;
    node.textContent = text;
    return node;
}

/** The picture's numbers as a table after the plot, hidden from sight and read by screen readers instead of the SVG. */
export function paintTable(plot: HTMLElement, table: PictureTable | undefined): void {
    const next = plot.nextElementSibling;
    const old = next instanceof HTMLElement && next.classList.contains('picture__data') ? next : null;
    if (!table || table.rows.length === 0) {
        old?.remove();
        return;
    }
    // A table box ignores a 1px width, so the hiding goes on a wrapper.
    const wrapper = document.createElement('div');
    wrapper.className = 'picture__data visually-hidden';
    const element = document.createElement('table');
    wrapper.append(element);
    element.createCaption().textContent = TABLE.caption;
    const headRow = element.createTHead().insertRow();
    for (const text of table.head) headRow.append(cell('th', text, 'col'));
    const body = element.createTBody();
    for (const row of table.rows) {
        const line = body.insertRow();
        for (const [i, text] of row.entries()) line.append(i === 0 ? cell('th', text, 'row') : cell('td', text));
    }
    if (old) old.replaceWith(wrapper);
    else plot.after(wrapper);
}
