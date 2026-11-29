import { ADDRESS } from './copy.ts';
import { COMPARE } from './copy-compare.ts';
import { html, type SafeHtml } from './html.ts';

export function renderCompare(): SafeHtml {
    return html`<h2 id="compare-heading" class="details__title">${COMPARE.heading}</h2>
<p class="compare__intro">${COMPARE.intro}</p>
<div class="field">
    <label class="field__label" for="compare-input">${COMPARE.field}</label>
    <div class="field__control address-field">
        <input id="compare-input" class="field__input address-field__input" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="${COMPARE.placeholder}" />
        <button id="compare-paste" class="address-field__paste" type="button" hidden>${ADDRESS.paste}</button>
    </div>
</div>
<p id="compare-guard" class="guard-line" role="status" hidden></p>
<div id="compare-result" class="compare__result" role="status" hidden>
    <p class="compare__verdict"><span class="compare__mark" aria-hidden="true"></span><span id="compare-verdict"></span></p>
    <p id="compare-why" class="compare__why"></p>
    <dl id="compare-rows" class="compare__rows" hidden>
        <div class="compare__row"><dt>${COMPARE.first}</dt><dd id="compare-first" class="compare__text"></dd></div>
        <div class="compare__row"><dt>${COMPARE.second}</dt><dd id="compare-second" class="compare__text"></dd></div>
    </dl>
</div>`;
}
