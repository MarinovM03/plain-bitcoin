import type { CharRole } from '../gauges/types.ts';
import { ADDRESS } from './copy.ts';
import { html, type SafeHtml } from './html.ts';
import { noteLine } from './output.ts';

export const ADDRESS_SAMPLES: Record<keyof typeof ADDRESS.samples, string> = {
    p2tr: 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0',
    p2wpkh: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
    p2pkh: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
    p2sh: '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy',
};

/**
 * The first example address in BIP 173, split into its parts: prefix, separator, version, 32 characters of
 * program and 6 of checksum. Drawn on the home tile.
 */
export const SAMPLE_PARTS: { text: string; roles: readonly CharRole[] } = {
    text: 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
    roles: [
        'hrp',
        'hrp',
        'separator',
        'version',
        ...new Array<CharRole>(32).fill('program'),
        ...new Array<CharRole>(6).fill('checksum'),
    ],
};

export function renderAddressInputs(): SafeHtml {
    return html`<div class="field">
    <label class="field__label" for="address-input">${ADDRESS.field}</label>
    <div class="field__control address-field" data-field-group>
        <input id="address-input" class="field__input address-field__input" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="${ADDRESS.placeholder}" />
        <button id="address-paste" class="address-field__paste" type="button" hidden>${ADDRESS.paste}</button>
    </div>
</div>
<p id="address-guard" class="guard-line" role="status" hidden></p>`;
}

export function renderAddressMore(): SafeHtml {
    const samples = (Object.keys(ADDRESS_SAMPLES) as (keyof typeof ADDRESS_SAMPLES)[]).map(
        (type) =>
            html`<button class="chip" type="button" data-sample="${ADDRESS_SAMPLES[type]}">${ADDRESS.samples[type]}</button>`,
    );
    return html`<fieldset class="presets">
    <legend class="visually-hidden">${ADDRESS.samplesLabel}</legend>
    <div class="presets__list">${samples}</div>
</fieldset>
${noteLine(ADDRESS.offline)}`;
}

export function renderAddressDetail(): SafeHtml {
    return html`<div class="tool__more address-more">
    <section id="address-parts" class="details address-parts" aria-labelledby="address-parts-heading" hidden>
        <h2 id="address-parts-heading" class="details__title">${ADDRESS.partsHeading}</h2>
        <p id="address-text" class="address-parts__text"></p>
        <p id="address-bytes" class="address-parts__text address-parts__text--bytes" hidden></p>
        <dl id="address-legend" class="address-parts__legend"></dl>
        <p id="address-about" class="note-line" hidden></p>
        <p id="address-multisig" class="note-line" hidden>${ADDRESS.multisig}</p>
    </section>
    <section id="address-compare" class="details compare" aria-labelledby="compare-heading" hidden></section>
    <section class="details lookup" aria-labelledby="lookup-heading">
        <h2 id="lookup-heading" class="details__title">${ADDRESS.lookupHeading}</h2>
        <p class="lookup__note">${ADDRESS.apiNote}</p>
        <button id="address-lookup" class="button button--block" type="button" disabled>${ADDRESS.lookUp}</button>
        <p id="address-lookup-status" class="source-line" role="status" hidden></p>
        <dl id="address-chain" class="stats" hidden></dl>
        <a id="address-explorer" class="lookup__link" href="https://mempool.space/" target="_blank" rel="noopener noreferrer" hidden>${ADDRESS.explorer} <span aria-hidden="true">↗</span></a>
    </section>
</div>`;
}
