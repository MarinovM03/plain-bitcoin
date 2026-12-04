import { ADDRESS_SAMPLES } from './address-view.ts';
import { ADDRESS, QUANTUM } from './copy.ts';
import { html, type SafeHtml } from './html.ts';
import { lookupButton } from './output.ts';

const SAMPLES = ['p2wpkh', 'p2tr', 'p2pkh'] as const;

export function renderQuantumInputs(): SafeHtml {
    return html`<div class="field">
    <label class="field__label" for="quantum-input">${ADDRESS.field}</label>
    <div class="field__control address-field" data-field-group>
        <input id="quantum-input" class="field__input address-field__input" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="${ADDRESS.placeholder}" />
        <button id="quantum-paste" class="address-field__paste" type="button" hidden>${ADDRESS.paste}</button>
    </div>
</div>
<p id="quantum-guard" class="guard-line" role="status" hidden></p>
<p id="quantum-type" class="key-type" hidden></p>`;
}

/** The one step that leaves the browser sits right under the answer, with what it sends said first. */
export function renderQuantumCheck(): SafeHtml {
    return html`<figure id="quantum-parts" class="quantum-parts" hidden>
    <p id="quantum-parts-text" class="quantum-parts__text"></p>
    <figcaption id="quantum-parts-note" class="quantum-parts__note"></figcaption>
</figure>
<div class="quantum-check">
    <p class="lookup__note">${ADDRESS.apiNote}</p>
    ${lookupButton('quantum-lookup', QUANTUM.lookUp)}
    <p id="quantum-status" class="source-line" role="status" hidden></p>
    <dl id="quantum-stats" class="quantum-stats" hidden></dl>
    <p id="quantum-since" class="quantum-since" hidden></p>
    <a id="quantum-explorer" class="lookup__link" href="https://mempool.space/" target="_blank" rel="noopener noreferrer" hidden>${ADDRESS.explorer} <span aria-hidden="true">↗</span></a>
</div>`;
}

/** Sits under the picture's three boxes; its words arrive with the page's own code. */
export function renderQuantumKeys(): SafeHtml {
    return html`<details id="quantum-keys" class="key-help" hidden>
    <summary class="key-help__toggle"></summary>
    <dl class="key-help__list"></dl>
</details>`;
}

export function renderQuantumMore(): SafeHtml {
    const samples = SAMPLES.map(
        (type) =>
            html`<button class="chip" type="button" data-sample="${ADDRESS_SAMPLES[type]}">${ADDRESS.samples[type]}</button>`,
    );
    return html`<fieldset class="presets">
    <legend class="visually-hidden">${ADDRESS.samplesLabel}</legend>
    <div class="presets__list">${samples}</div>
</fieldset>`;
}

/** Filled by the page's own code once it loads, so these words stay off the first load. */
export function renderQuantumDetail(): SafeHtml {
    return html`<div class="tool__more quantum-more">
    <section id="quantum-supply" class="details quantum-supply" aria-labelledby="quantum-supply-heading" hidden></section>
    <section id="quantum-about" class="details" aria-labelledby="quantum-about-heading" hidden></section>
    <section id="quantum-proposals" class="details" aria-labelledby="quantum-proposals-heading" hidden></section>
</div>`;
}
