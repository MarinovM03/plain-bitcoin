import { PAYMENT_TYPES } from '../model/fees.ts';
import { FEES } from './copy.ts';
import { segmentedControl } from './fields.ts';
import { html, type SafeHtml } from './html.ts';
import { noteLine } from './output.ts';

function countField(id: string, label: string, value: string): SafeHtml {
    return html`<div class="field">
    <label class="field__label" for="${id}">${label}</label>
    <div class="field__control count">
        <button class="count__step" type="button" data-count="${id}" data-step="-1" aria-label="${FEES.less(label)}"><span aria-hidden="true">−</span></button>
        <input id="${id}" class="field__input field__input--amount count__input" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" enterkeyhint="done" data-decimals="0" placeholder="${value}" value="${value}" />
        <button class="count__step" type="button" data-count="${id}" data-step="1" aria-label="${FEES.more(label)}"><span aria-hidden="true">+</span></button>
    </div>
</div>`;
}

export function renderFeesInputs(): SafeHtml {
    return html`${segmentedControl({
        name: 'fees-type',
        legend: FEES.type,
        choices: PAYMENT_TYPES.map((type) => ({ value: type, label: FEES.types[type] })),
        selected: 'segwit',
    })}
<div class="count-row">
    ${countField('fees-inputs', FEES.inputs, '1')}
    ${countField('fees-outputs', FEES.outputs, '2')}
</div>
${noteLine(FEES.hint)}`;
}

/** Filled in once the fees are known. */
export function renderFeesDetail(): SafeHtml {
    return html`<div id="fees-detail" class="tool__more fees-detail" hidden></div>`;
}
