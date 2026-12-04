import type { ToolId } from '../tools/index.ts';
import type { Month } from '../util/month.ts';
import { renderAddressDetail, renderAddressInputs, renderAddressMore } from './address-view.ts';
import { renderBirthFind, renderBirthInputs, renderBirthMore } from './birth-view.ts';
import { renderConvert } from './convert-view.ts';
import { ADDRESS, BIRTH, BLOCK, DIFFICULTY, FIELDS, PICTURE, POWER, QUANTUM, TOOL_PAGE, TOOLS } from './copy.ts';
import { renderDcaDetail, renderDcaInputs, renderDcaKey, renderDcaMore } from './dca-view.ts';
import { renderFeesDetail, renderFeesInputs, renderFeesMore } from './fees-view.ts';
import { html, type SafeHtml } from './html.ts';
import { renderLeft } from './left-view.ts';
import { infoPanel, moreOptions, pictureFrame, resultBlock, shareSection, sourceLine } from './output.ts';
import { renderPowerDetail, renderPowerInputs, renderPowerMore, renderPowerYears } from './power-view.ts';
import {
    renderQuantumCheck,
    renderQuantumDetail,
    renderQuantumInputs,
    renderQuantumKeys,
    renderQuantumMore,
} from './quantum-view.ts';
import { renderStackDetail, renderStackInputs, renderStackKeep, renderStackMore } from './stack-view.ts';

type CalculatorId = Exclude<ToolId, 'miner' | 'halving' | 'tx' | 'left' | 'convert' | 'block' | 'difficulty'>;

/** Pages that wait for something the visitor gives: what the answer and the source line say until then. */
const IDLE: Partial<Record<CalculatorId, { empty: string; source: string }>> = {
    address: { empty: ADDRESS.empty, source: ADDRESS.sourceIdle },
    quantum: { empty: QUANTUM.empty, source: QUANTUM.sourceIdle },
    birth: { empty: BIRTH.empty, source: BIRTH.sourceIdle },
};

interface Calculator {
    inputs: SafeHtml;
    more: [string, SafeHtml];
    detail: SafeHtml;
    caption: string;
    head?: { title: string; key?: SafeHtml };
    afterResult?: SafeHtml;
    inPicture?: SafeHtml;
    below?: SafeHtml;
}

const EARLIEST_MONTH: Month = { year: 2010, month: 7 };

function thisMonth(): Month {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

function calculator(id: CalculatorId): Calculator {
    switch (id) {
        case 'power':
            return {
                inputs: renderPowerInputs(EARLIEST_MONTH, thisMonth()),
                more: [POWER.presetsLabel, renderPowerMore()],
                detail: renderPowerDetail(),
                caption: PICTURE.powerEmpty,
                head: { title: PICTURE.powerTitle },
                below: renderPowerYears(EARLIEST_MONTH, thisMonth()),
            };
        case 'dca':
            return {
                inputs: renderDcaInputs(EARLIEST_MONTH, thisMonth()),
                more: [FIELDS.more, renderDcaMore()],
                detail: renderDcaDetail(),
                caption: PICTURE.dcaEmpty,
                head: { title: PICTURE.dcaTitle, key: renderDcaKey() },
            };
        case 'fees':
            return {
                inputs: renderFeesInputs(),
                more: [FIELDS.more, renderFeesMore()],
                detail: renderFeesDetail(),
                caption: PICTURE.feesEmpty,
                head: { title: PICTURE.feesTitle },
            };
        case 'stack':
            return {
                inputs: renderStackInputs(),
                more: [FIELDS.more, renderStackMore()],
                detail: renderStackDetail(),
                caption: PICTURE.stackEmpty,
                head: { title: PICTURE.stackTitle },
                afterResult: renderStackKeep(),
            };
        case 'address':
            return {
                inputs: renderAddressInputs(),
                more: [ADDRESS.samplesLabel, renderAddressMore()],
                detail: renderAddressDetail(),
                caption: PICTURE.addressEmpty,
            };
        case 'birth':
            return {
                inputs: renderBirthInputs(),
                more: [BIRTH.samplesLabel, renderBirthMore()],
                detail: html`<div id="birth-detail" class="tool__more" hidden>
    <section class="details" aria-labelledby="birth-numbers-heading">
        <h2 id="birth-numbers-heading" class="details__title">${BLOCK.numbersHeading}</h2>
        <dl id="birth-numbers" class="stats stats--grid"></dl>
    </section>
</div>`,
                caption: PICTURE.birthEmpty,
                head: { title: PICTURE.birthTitle },
                afterResult: renderBirthFind(),
            };
        case 'quantum':
            return {
                inputs: renderQuantumInputs(),
                more: [ADDRESS.samplesLabel, renderQuantumMore()],
                detail: renderQuantumDetail(),
                caption: PICTURE.quantumEmpty,
                head: { title: PICTURE.quantumTitle },
                afterResult: renderQuantumCheck(),
                inPicture: renderQuantumKeys(),
            };
    }
}

export function toolHead(id: ToolId): SafeHtml {
    return html`<header class="tool__head">
    <h1 class="tool__title" tabindex="-1">${TOOLS[id].name}</h1>
    <p class="tool__description">${TOOLS[id].description}</p>
</header>`;
}

/**
 * A calculator page, in reading order: its plain name, the inputs, the answer, the picture, then sharing and the
 * rest. On a wide screen the picture stands beside the calculator, in the room a scene takes on the machines.
 */
function page(id: CalculatorId, screen: SafeHtml, below: SafeHtml): SafeHtml {
    return html`<article class="tool tool--${id} machine">
    <div class="machine__body">
        <div class="tool__screen">${toolHead(id)}${screen}</div>
        <div class="tool__below">${below}</div>
    </div>
</article>`;
}

function renderCalculator(id: CalculatorId): SafeHtml {
    const address = id === 'address' || id === 'quantum';
    const parts = calculator(id);
    return page(
        id,
        html`<form class="tool__inputs" aria-label="${address ? TOOL_PAGE.addressLabel : TOOL_PAGE.inputsLabel}" novalidate>
            <div class="tool__fields">${parts.inputs}</div>
        </form>
        ${resultBlock({
            id: 'tool-result',
            label: address ? ADDRESS.resultLabel : TOOL_PAGE.resultLabel,
            empty: IDLE[id]?.empty ?? TOOL_PAGE.resultEmpty,
        })}
        ${parts.afterResult ?? ''}
        ${infoPanel(id)}
        ${pictureFrame(parts.caption, parts.head, parts.inPicture)}
        ${parts.below ?? ''}
        ${shareSection()}
        <form class="tool__more" novalidate>${moreOptions(...parts.more)}</form>`,
        html`${parts.detail}
        ${sourceLine(TOOLS[id].privacy, IDLE[id]?.source ?? TOOL_PAGE.sourcePending)}`,
    );
}

/** The last block: nothing to type, so the answer comes straight under the name. */
function renderBlock(): SafeHtml {
    return html`<article class="tool tool--block machine">
    <div class="machine__body">
        <div class="tool__screen">${toolHead('block')}
            ${resultBlock({ id: 'tool-result', label: TOOL_PAGE.resultLabel, empty: BLOCK.loading })}
            <a id="block-explorer" class="lookup__link block-explorer" href="https://mempool.space/" target="_blank" rel="noopener noreferrer" hidden>${BLOCK.explorer} <span aria-hidden="true">↗</span></a>
            <section id="block-pick" class="block-pick" aria-labelledby="block-pick-heading" hidden>
                <h2 id="block-pick-heading" class="block-pick__title">${BLOCK.pick}</h2>
                <div id="block-pick-row" class="block-pick__row" role="group" aria-labelledby="block-pick-heading"></div>
            </section>
            ${infoPanel('block')}
            ${pictureFrame(PICTURE.blockEmpty, { title: PICTURE.blockTitle })}
            ${shareSection()}
        </div>
        <div class="tool__below">
            <div id="block-detail" class="tool__more" hidden>
                <section class="details" aria-labelledby="block-numbers-heading">
                    <h2 id="block-numbers-heading" class="details__title">${BLOCK.numbersHeading}</h2>
                    <dl id="block-numbers" class="stats stats--grid"></dl>
                </section>
            </div>
            ${sourceLine(TOOLS.block.privacy)}
        </div>
    </div>
</article>`;
}

/** Difficulty clock: nothing to type, so the answer comes straight under the name. */
function renderDifficulty(): SafeHtml {
    return html`<article class="tool tool--difficulty machine">
    <div class="machine__body">
        <div class="tool__screen">${toolHead('difficulty')}
            ${resultBlock({ id: 'tool-result', label: TOOL_PAGE.resultLabel, empty: DIFFICULTY.loading })}
            ${infoPanel('difficulty')}
            ${pictureFrame(PICTURE.difficultyEmpty, { title: PICTURE.difficultyTitle })}
            ${shareSection()}
        </div>
        <div class="tool__below">
            <div id="difficulty-detail" class="tool__more" hidden>
                <section class="details" aria-labelledby="difficulty-numbers-heading">
                    <h2 id="difficulty-numbers-heading" class="details__title">${DIFFICULTY.numbersHeading}</h2>
                    <dl id="difficulty-numbers" class="stats stats--grid"></dl>
                </section>
            </div>
            ${sourceLine(TOOLS.difficulty.privacy)}
        </div>
    </div>
</article>`;
}

export function renderToolPage(id: Exclude<ToolId, 'miner' | 'halving' | 'tx'>): SafeHtml {
    if (id === 'block') return renderBlock();
    if (id === 'difficulty') return renderDifficulty();
    if (id === 'convert') return renderConvert(toolHead(id));
    return id === 'left' ? renderLeft() : renderCalculator(id);
}
