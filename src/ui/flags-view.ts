import { FLAGS, PICTURE, TOOL_PAGE, TOOLS } from './copy.ts';
import { html, type SafeHtml } from './html.ts';
import { infoPanel, moreOptions, resultBlock, shareSection, sourceLine } from './output.ts';

/**
 * Red-flag check: the message box, the verdict, the list of what it found, then the message marked up where a
 * picture would stand on the other pages. The words for every flag load with the page's own code.
 */
export function renderFlags(head: SafeHtml): SafeHtml {
    const samples = FLAGS.samples.map(
        (label, index) => html`<button class="chip" type="button" data-sample="${String(index)}">${label}</button>`,
    );
    return html`<article class="tool tool--flags machine">
    <div class="machine__body">
        <div class="tool__screen">${head}
            <form class="tool__inputs" aria-label="${TOOL_PAGE.inputsLabel}" novalidate>
                <div class="tool__fields">
                    <div class="field">
                        <label class="field__label" for="flags-input">${FLAGS.field}</label>
                        <div class="field__control flags-field">
                            <textarea id="flags-input" class="field__input flags-input" rows="6" maxlength="6000" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${FLAGS.placeholder}"></textarea>
                            <button id="flags-paste" class="address-field__paste flags-field__paste" type="button" hidden>${FLAGS.paste}</button>
                        </div>
                    </div>
                    <p class="note-line">${FLAGS.note}</p>
                    <p id="flags-guard" class="guard-line" role="status" hidden></p>
                </div>
            </form>
            ${resultBlock({ id: 'tool-result', label: TOOL_PAGE.resultLabel, empty: FLAGS.empty })}
            <section id="flags-found" class="flags-found" aria-labelledby="flags-found-heading" hidden>
                <h2 id="flags-found-heading" class="flags-found__title">${FLAGS.listHeading}</h2>
                <ol id="flags-list" class="flag-list"></ol>
            </section>
            ${infoPanel('flags')}
            <section class="picture picture--titled flags-marked" aria-labelledby="flags-marked-heading">
                <div class="picture__head">
                    <h2 id="flags-marked-heading" class="picture__title">${FLAGS.markedTitle}</h2>
                </div>
                <p id="flags-text" class="flags-text"><span class="result__empty">${FLAGS.empty}</span></p>
                <div class="picture__foot"><p id="flags-caption" class="picture__caption">${PICTURE.flagsEmpty}</p></div>
            </section>
            ${shareSection()}
            <form class="tool__more" novalidate>${moreOptions(
                FLAGS.samplesLabel,
                html`<fieldset class="presets">
    <legend class="visually-hidden">${FLAGS.samplesLabel}</legend>
    <div class="presets__list">${samples}</div>
</fieldset>`,
            )}</form>
        </div>
        <div class="tool__below">${sourceLine(TOOLS.flags.privacy, '')}</div>
    </div>
</article>`;
}
