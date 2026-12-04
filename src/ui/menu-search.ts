import type { ToolId } from '../tools/index.ts';
import { MENU_SEARCH } from './copy-menu.ts';

export function fold(text: string): string {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Every word of the query starts a word of the text, so "hal" finds Halving clock and "price" finds the converter. */
export function matches(query: string, text: string): boolean {
    const words = fold(text).split(/[^\p{L}\p{N}]+/u);
    return fold(query)
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .every((part) => words.some((word) => word.startsWith(part)));
}

/** Filters the menu as you type; Enter opens the first machine left, the down arrow moves into the list. */
export function bindMenuSearch(menu: HTMLElement, input: HTMLInputElement): void {
    const links = [...menu.querySelectorAll<HTMLAnchorElement>('.menu__link[data-nav]')];
    const groups = [...menu.querySelectorAll<HTMLElement>('.menu__group')];
    const none = menu.querySelector<HTMLElement>('#menu-none');
    const texts = new Map(
        links.map((link) => [link, `${link.textContent ?? ''} ${MENU_SEARCH.words[link.dataset.nav as ToolId] ?? ''}`]),
    );
    const shown = () => links.filter((link) => !link.closest('li')?.hidden);

    function apply(): void {
        const query = input.value.trim();
        for (const [link, text] of texts) {
            const item = link.closest('li');
            if (item) item.hidden = !matches(query, text);
        }
        for (const group of groups) group.hidden = !group.querySelector('li:not([hidden])');
        if (!none) return;
        none.hidden = shown().length > 0;
        none.textContent = none.hidden ? '' : MENU_SEARCH.none(query);
    }

    input.addEventListener('input', apply);
    input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            shown()[0]?.click();
        } else if (event.key === 'ArrowDown') {
            const first = shown()[0];
            if (!first) return;
            event.preventDefault();
            first.focus();
        }
    });
    menu.addEventListener('toggle', (event) => {
        if ((event as ToggleEvent).newState !== 'closed' || input.value === '') return;
        input.value = '';
        apply();
    });
    apply();
}
