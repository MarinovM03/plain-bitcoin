import { ROAD } from './copy.ts';
import { html, type SafeHtml } from './html.ts';
import { lookupButton } from './output.ts';

function part(id: string, name: string, placeholder: string, size: number, autocomplete: string): SafeHtml {
    return html`<label class="road-day__part road-day__part--${id}" for="road-${id}">
        <span class="road-day__name">${name}</span>
        <span class="field__control">
            <input id="road-${id}" class="field__input road-day__input" type="text" inputmode="numeric" autocomplete="${autocomplete}" spellcheck="false" enterkeyhint="${id === 'year' ? 'done' : 'next'}" maxlength="${size}" placeholder="${placeholder}" />
        </span>
    </label>`;
}

/** Three plain boxes, day first: a typed date is quicker than a date picker scrolled back decades. */
export function renderRoadInputs(): SafeHtml {
    return html`<fieldset class="field road-day">
    <legend class="field__label">${ROAD.legend}</legend>
    <div class="road-day__parts">
        ${part('day', ROAD.day, 'DD', 2, 'off')}
        ${part('month', ROAD.month, 'MM', 2, 'off')}
        ${part('year', ROAD.year, 'YYYY', 4, 'off')}
    </div>
    <p id="road-problem" class="road-day__problem" hidden></p>
</fieldset>`;
}

/**
 * Under the answer: the steps either side of the date, then, for a day from the first block on, the one lookup that
 * leaves the browser, with what it sends said first.
 */
export function renderRoadAfter(): SafeHtml {
    return html`<section id="road-around" class="road-around" aria-labelledby="road-around-title" hidden>
    <h2 id="road-around-title" class="road-around__title">${ROAD.around}</h2>
    <p id="road-also" class="road-around__also" hidden></p>
    <div id="road-around-cards" class="road-around__cards"></div>
</section>
<div id="road-block" class="road-block" hidden>
    <p class="lookup__note">${ROAD.note}</p>
    ${lookupButton('road-find', ROAD.find)}
    <p id="road-status" class="source-line" role="status" hidden></p>
    <div id="road-found" class="road-found" hidden>
        <p id="road-found-title" class="road-found__title"></p>
        <p id="road-found-line" class="road-found__line"></p>
        <figure class="road-words">
            <figcaption id="road-words-label" class="road-words__label"></figcaption>
            <blockquote id="road-words-text" class="road-words__text"></blockquote>
        </figure>
        <a id="road-explorer" class="lookup__link" href="https://mempool.space/" target="_blank" rel="noopener noreferrer"></a>
    </div>
</div>`;
}

/** Filled by the page's code: the stepper under the road, and every step folded into one list. */
export function renderRoadStory(): SafeHtml {
    return html`<section id="road-story" class="road-story" aria-labelledby="road-story-title"></section>`;
}

export function renderRoadList(): SafeHtml {
    return html`<div id="road-list" class="road-list"></div>`;
}

export function renderRoadMore(): SafeHtml {
    const samples = ROAD.samples.map(
        (sample) => html`<button class="chip" type="button" data-day="${sample.day}">${sample.label}</button>`,
    );
    return html`<fieldset class="presets">
    <legend class="visually-hidden">${ROAD.samplesLabel}</legend>
    <div class="presets__list">${samples}</div>
</fieldset>`;
}
