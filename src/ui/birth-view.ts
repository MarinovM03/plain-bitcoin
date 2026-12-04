import { BIRTH } from './copy.ts';
import { html, type SafeHtml } from './html.ts';

export function renderBirthInputs(): SafeHtml {
    return html`<div class="field">
    <label class="field__label" for="birth-day">${BIRTH.field}</label>
    <div class="field__control">
        <input id="birth-day" class="field__input birth-day" type="date" min="1900-01-01" required />
    </div>
</div>`;
}

/** The miner's words, then the one step that leaves the browser, with what it sends said first. */
export function renderBirthFind(): SafeHtml {
    return html`<figure id="birth-message" class="birth-message" hidden>
    <figcaption id="birth-message-label" class="birth-message__label"></figcaption>
    <blockquote id="birth-message-text" class="birth-message__text"></blockquote>
</figure>
<div class="birth-find">
    <p class="lookup__note">${BIRTH.note}</p>
    <button id="birth-find" class="button button--block" type="button" disabled>${BIRTH.find}</button>
    <p id="birth-status" class="source-line" role="status" hidden></p>
</div>`;
}

export function renderBirthMore(): SafeHtml {
    const samples = BIRTH.samples.map(
        (sample) => html`<button class="chip" type="button" data-day="${sample.day}">${sample.label}</button>`,
    );
    return html`<fieldset class="presets">
    <legend class="visually-hidden">${BIRTH.samplesLabel}</legend>
    <div class="presets__list">${samples}</div>
</fieldset>`;
}
