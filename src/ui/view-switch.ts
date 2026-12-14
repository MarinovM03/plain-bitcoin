import { find } from '../util/dom.ts';

export type PictureView = 'chart' | 'scene';

let chosen: PictureView = 'chart';

/** Binds a page's Chart / 3D switch. The choice holds for the rest of the visit, from one of these pages to the next. */
export function bindViews(root: HTMLElement): () => void {
    const views = find(root, '.views');
    const buttons = [...views.querySelectorAll<HTMLButtonElement>('.views__button')];
    const show = (view: PictureView) => {
        chosen = view;
        views.dataset.view = view;
        for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.view === view));
    };
    const click = (event: Event) => {
        const view = (event.currentTarget as HTMLButtonElement).dataset.view;
        if (view === 'chart' || view === 'scene') show(view);
    };
    for (const button of buttons) button.addEventListener('click', click);
    show(chosen);
    return () => {
        for (const button of buttons) button.removeEventListener('click', click);
    };
}
