import { PART_EVENT } from '../hero/bus.ts';

export interface PartWords {
    readonly label: string;
    readonly body: readonly string[];
}

export interface PartsOptions<P extends string> {
    readonly parts: Readonly<Record<P, PartWords>>;
    readonly sceneLabel: string;
    readonly close: string;
    /** A live line for the open card, or '' for none. */
    readonly now: (part: P) => string;
    /** Called whenever the open part or the room the card needs changes, so the page can tell the scene. */
    readonly changed: () => void;
}

export interface Parts<P extends string> {
    readonly focus: P | null;
    /** Share of the box, from the bottom, the open card needs clear; 0 when it has to cover the scene. */
    room(): number;
    /** Shows or hides a part whose point is not in the scene right now. */
    offer(part: P, shown: boolean): void;
    /** Repaints the open card's live line. */
    refresh(): void;
    dispose(): void;
}

const CARD_GAP_PX = 16;
/** Past this share of the box the card would squeeze the scene too small, so it covers it instead. */
const MAX_ROOM = 0.55;

/**
 * Labels on the parts of a machine's scene and the card each one opens. A tap on a label or on the part itself
 * opens it; Close, Escape, the same part again or empty space closes it.
 */
export function mountParts<P extends string>(stage: HTMLElement, options: PartsOptions<P>): Parts<P> {
    const names = Object.keys(options.parts) as P[];
    const id = `${stage.dataset.machine ?? 'scene'}-part`;
    let focus: P | null = null;

    const card = document.createElement('div');
    card.className = 'part-card';
    card.id = id;
    card.hidden = true;
    card.setAttribute('role', 'region');
    const title = document.createElement('h2');
    title.className = 'part-card__title';
    title.id = `${id}-title`;
    card.setAttribute('aria-labelledby', title.id);
    const longest = Math.max(...names.map((name) => options.parts[name].body.length));
    const lines = Array.from({ length: longest }, () => document.createElement('p'));
    const now = document.createElement('p');
    now.className = 'part-card__now';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'button';
    close.textContent = options.close;
    card.append(title, ...lines, now, close);

    const pins = names.map((name) => {
        const pin = document.createElement('button');
        pin.type = 'button';
        pin.className = 'pin';
        pin.dataset.anchor = name;
        pin.setAttribute('aria-expanded', 'false');
        pin.setAttribute('aria-controls', id);
        pin.setAttribute('aria-label', options.parts[name].label);
        const words = document.createElement('span');
        words.className = 'pin__words';
        words.textContent = options.parts[name].label;
        pin.append(words);
        pin.addEventListener('click', () => pick(focus === name ? null : name));
        return pin;
    });
    stage.append(...pins, card);
    stage.setAttribute('aria-label', options.sceneLabel);

    function refresh(): void {
        if (!focus) return;
        const line = options.now(focus);
        if (now.textContent !== line) now.textContent = line;
        now.hidden = line === '';
    }

    function pick(part: P | null): void {
        if (part === focus) return;
        focus = part;
        for (const pin of pins) pin.setAttribute('aria-expanded', String(pin.dataset.anchor === part));
        card.hidden = part === null;
        if (part) {
            title.textContent = options.parts[part].label;
            lines.forEach((line, i) => {
                line.textContent = options.parts[part].body[i] ?? '';
                line.hidden = line.textContent === '';
            });
            refresh();
        }
        options.changed();
    }

    function room(): number {
        if (!focus) {
            stage.removeAttribute('data-covered');
            return 0;
        }
        const below = Math.max(0, Math.round(stage.getBoundingClientRect().bottom - window.innerHeight));
        card.style.setProperty('--below', `${below}px`);
        const share = (card.offsetHeight + CARD_GAP_PX * 2 + below) / Math.max(1, stage.clientHeight);
        stage.toggleAttribute('data-covered', share > MAX_ROOM);
        return share > MAX_ROOM ? 0 : share;
    }

    // The box is only worth reading while the scene is live; its labels are hidden otherwise.
    const syncScene = () => {
        const live = document.documentElement.dataset.scene === 'live';
        if (live) {
            stage.removeAttribute('aria-hidden');
            stage.setAttribute('role', 'group');
        } else {
            stage.setAttribute('aria-hidden', 'true');
            stage.removeAttribute('role');
            pick(null);
        }
    };
    const sceneState = new MutationObserver(syncScene);
    sceneState.observe(document.documentElement, { attributes: true, attributeFilter: ['data-scene'] });
    syncScene();

    const isPart = (name: string | null): name is P => names.includes(name as P);
    const onPart = (event: Event) => {
        const part = (event as CustomEvent<string | null>).detail;
        pick(isPart(part) && part !== focus && !pins[names.indexOf(part)]?.hidden ? part : null);
    };
    stage.addEventListener(PART_EVENT, onPart);
    // The box can reach below the screen before it sticks, so the card follows the box's visible edge.
    const onScroll = () => {
        if (focus) options.changed();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    close.addEventListener('click', () => {
        const opener = pins.find((pin) => pin.dataset.anchor === focus);
        pick(null);
        opener?.focus();
    });
    const onKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && focus) pick(null);
    };
    document.addEventListener('keydown', onKey);

    return {
        get focus() {
            return focus;
        },
        room,
        offer(part, shown) {
            const pin = pins[names.indexOf(part)];
            if (!pin || pin.hidden === !shown) return;
            pin.hidden = !shown;
            if (!shown && focus === part) pick(null);
        },
        refresh,
        dispose() {
            sceneState.disconnect();
            stage.removeEventListener(PART_EVENT, onPart);
            window.removeEventListener('scroll', onScroll);
            document.removeEventListener('keydown', onKey);
        },
    };
}
