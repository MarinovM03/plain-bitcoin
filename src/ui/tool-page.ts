import type { MachineId } from '../hero/bus.ts';
import type { ToolId } from '../tools/index.ts';
import type { Month } from '../util/month.ts';
import { renderAddressDetail, renderAddressInputs, renderAddressMore } from './address-view.ts';
import { renderConvert } from './convert-view.ts';
import { ADDRESS, BLOCK, DIFFICULTY, FIELDS, PICTURE, POWER, QUANTUM, ROAD, TOOL_PAGE, TOOLS } from './copy.ts';
import { renderDcaDetail, renderDcaInputs, renderDcaKey, renderDcaMore } from './dca-view.ts';
import { renderFeesDetail, renderFeesInputs } from './fees-view.ts';
import { html, type SafeHtml } from './html.ts';
import { renderLeft } from './left-view.ts';
import { infoPanel, moreOptions, pictureFrame, resultBlock, sceneBox, shareSection, sourceLine } from './output.ts';
import { renderPowerDetail, renderPowerInputs, renderPowerMore, renderPowerYears } from './power-view.ts';
import {
    renderQuantumCheck,
    renderQuantumDetail,
    renderQuantumInputs,
    renderQuantumKeys,
    renderQuantumMore,
} from './quantum-view.ts';
import { renderRoadAfter, renderRoadInputs, renderRoadList, renderRoadMore, renderRoadStory } from './road-view.ts';
import { renderStackDetail, renderStackInputs, renderStackKeep, renderStackMore } from './stack-view.ts';

type CalculatorId = Exclude<ToolId, 'miner' | 'halving' | 'tx' | 'left' | 'convert' | 'block' | 'difficulty'>;

/** Pages that wait for something the visitor gives: what the answer and the source line say until then. */
const IDLE: Partial<Record<CalculatorId, { empty: string; source: string }>> = {
    address: { empty: ADDRESS.empty, source: ADDRESS.sourceIdle },
    quantum: { empty: QUANTUM.empty, source: QUANTUM.sourceIdle },
    road: { empty: ROAD.empty, source: ROAD.sourceIdle },
};

interface Calculator {
    inputs: SafeHtml;
    more?: [string, SafeHtml];
    detail: SafeHtml;
    caption: string;
    scene?: MachineId;
    /** A scene the picture box can show instead of the chart; the chart stays the first view and the postcard's. */
    sceneView?: MachineId;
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
                sceneView: 'shelf',
            };
        case 'dca':
            return {
                inputs: renderDcaInputs(EARLIEST_MONTH, thisMonth()),
                more: [FIELDS.more, renderDcaMore()],
                detail: renderDcaDetail(),
                caption: PICTURE.dcaEmpty,
                head: { title: PICTURE.dcaTitle, key: renderDcaKey() },
                sceneView: 'columns',
            };
        case 'fees':
            return {
                inputs: renderFeesInputs(),
                detail: renderFeesDetail(),
                caption: PICTURE.feesEmpty,
                scene: 'parcel',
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
                sceneView: 'safe',
            };
        case 'address':
            return {
                inputs: renderAddressInputs(),
                more: [ADDRESS.samplesLabel, renderAddressMore()],
                detail: renderAddressDetail(),
                caption: PICTURE.addressEmpty,
                scene: 'tray',
            };
        case 'road':
            return {
                inputs: renderRoadInputs(),
                more: [ROAD.samplesLabel, renderRoadMore()],
                detail: renderRoadList(),
                caption: PICTURE.roadEmpty,
                scene: 'trail',
                head: { title: PICTURE.roadTitle },
                afterResult: renderRoadAfter(),
                inPicture: renderRoadStory(),
            };
        case 'quantum':
            return {
                inputs: renderQuantumInputs(),
                more: [ADDRESS.samplesLabel, renderQuantumMore()],
                detail: renderQuantumDetail(),
                caption: PICTURE.quantumEmpty,
                scene: 'vault',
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
 * rest. On a wide screen the picture stands beside the calculator; where the tool has a scene, the scene stands there
 * and the picture moves in with the words.
 */
function page(id: CalculatorId, screen: SafeHtml, below: SafeHtml, look: string): SafeHtml {
    return html`<article class="tool tool--${id}${look} machine">
    <div class="machine__body">
        <div class="tool__screen">${toolHead(id)}${screen}</div>
        <div class="tool__below">${below}</div>
    </div>
</article>`;
}

function pictureViews(picture: SafeHtml, machine: MachineId): SafeHtml {
    const text = TOOL_PAGE.views;
    return html`<div class="views" data-view="chart">
            <div class="views__switch" role="group" aria-label="${text.label}">
                <button class="views__button" type="button" data-view="chart" aria-pressed="true">${text.chart}</button>
                <button class="views__button" type="button" data-view="scene" aria-pressed="false">${text.scene}</button>
            </div>
            <div class="views__box">${picture}${sceneBox(machine)}</div>
        </div>`;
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
        ${parts.scene ? sceneBox(parts.scene) : ''}
        ${parts.afterResult ?? ''}
        ${infoPanel(id)}
        ${
            parts.sceneView
                ? pictureViews(pictureFrame(parts.caption, parts.head, parts.inPicture), parts.sceneView)
                : pictureFrame(parts.caption, parts.head, parts.inPicture)
        }
        ${parts.below ?? ''}
        ${shareSection()}
        ${parts.more ? html`<form class="tool__more" novalidate>${moreOptions(...parts.more)}</form>` : ''}`,
        html`${parts.detail}
        ${sourceLine(TOOLS[id].privacy, IDLE[id]?.source ?? TOOL_PAGE.sourcePending)}`,
        parts.scene ? ' tool--scene' : parts.sceneView ? ' tool--views' : '',
    );
}

/** The last block: nothing to type, so the answer comes straight under the name. */
function renderBlock(): SafeHtml {
    return html`<article class="tool tool--block tool--scene machine">
    <div class="machine__body">
        <div class="tool__screen">${toolHead('block')}
            ${resultBlock({ id: 'tool-result', label: TOOL_PAGE.resultLabel, empty: BLOCK.loading })}
            ${sceneBox('crate')}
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
    return html`<article class="tool tool--difficulty tool--scene machine">
    <div class="machine__body">
        <div class="tool__screen">${toolHead('difficulty')}
            ${resultBlock({ id: 'tool-result', label: TOOL_PAGE.resultLabel, empty: DIFFICULTY.loading })}
            ${sceneBox('scale')}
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
