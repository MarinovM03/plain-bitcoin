import { hrefFor } from '../app/routes.ts';
import { TOOLS } from './copy.ts';
import { ROAD_ERAS, ROAD_STEPS, ROAD_TEXT, type RoadEntry, shownWhen } from './copy-road.ts';
import { html, type SafeHtml } from './html.ts';

const ARROW_OUT = html`<span aria-hidden="true">↗</span>`;
const ARROW_ON = html`<span aria-hidden="true">→</span>`;

function links(entry: RoadEntry): SafeHtml {
    const cited = entry.cited ? html`<span class="road-card__cited">${ROAD_TEXT.story.cited}</span>` : '';
    const tool = entry.tool
        ? html`<a class="road-card__tool" href="${hrefFor(entry.tool)}">${ROAD_TEXT.story.open(TOOLS[entry.tool].name)} ${ARROW_ON}</a>`
        : '';
    return html`<p class="road-card__links"><a class="road-card__source" href="${entry.source}" target="_blank" rel="noopener noreferrer">${ROAD_TEXT.story.source}<span class="visually-hidden">: ${entry.title} ${ROAD_TEXT.story.newTab}</span> ${ARROW_OUT}</a>${tool}${cited}</p>`;
}

/** One step's story: a badge (its era, or where it sits from you), the date, what happened and why it matters. */
export function renderRoadCard(entry: RoadEntry, badge: string, gap: string | null, era: string): SafeHtml {
    return html`<article class="road-card road-card--${era}">
    <p class="road-card__meta"><span class="road-card__badge">${badge}</span>${gap === null ? '' : html`<span class="road-card__gap">${gap}</span>`}</p>
    <p class="road-card__when"><time datetime="${entry.when}">${shownWhen(entry)}</time></p>
    <h3 class="road-card__title">${entry.title}</h3>
    <p class="road-card__story">${entry.story}</p>
    <p class="road-card__why">${entry.why}</p>
    ${links(entry)}
</article>`;
}

/** The stepper under the road: arrows, the open step's card, and a jump to each era. */
export function renderRoadStory(): SafeHtml {
    const eras = ROAD_ERAS.map(
        (era) =>
            html`<button class="road-story__era road-story__era--${era.id}" type="button" data-era="${era.id}" aria-pressed="false">${ROAD_TEXT.picture.eras[era.id]}</button>`,
    );
    return html`<h2 id="road-story-title" class="visually-hidden">${ROAD_TEXT.story.label}</h2>
<div class="road-story__bar">
    <button id="road-prev" class="road-story__arrow" type="button" aria-label="${ROAD_TEXT.story.previous}"><span aria-hidden="true">‹</span></button>
    <p id="road-count" class="road-story__count"></p>
    <button id="road-next-step" class="road-story__arrow" type="button" aria-label="${ROAD_TEXT.story.next}"><span aria-hidden="true">›</span></button>
</div>
<div id="road-card" class="road-story__card"></div>
<p id="road-story-status" class="visually-hidden" aria-live="polite"></p>
<div class="road-story__eras" role="group" aria-label="${ROAD_TEXT.story.jump}">${eras}</div>`;
}

/** Every step on one line each, folded by default; a line opens that step's story above. */
export function renderRoadAll(): SafeHtml {
    let index = 0;
    const eras = ROAD_ERAS.map((era) => {
        const rows = era.entries.map((entry) => {
            const at = index++;
            return html`<li><button class="road-row" type="button" data-step="${at}"><span class="road-row__when">${shownWhen(entry)}</span><span class="road-row__title">${entry.title}</span></button></li>`;
        });
        const next =
            era.id === 'bitcoin'
                ? html`<li id="road-next" class="road-row road-row--next" hidden>
    <span id="road-next-when" class="road-row__when"></span>
    <span class="road-row__title"><span id="road-next-title"></span> <span id="road-next-why" class="road-row__note"></span> <a class="road-card__tool" href="${hrefFor('halving')}">${ROAD_TEXT.story.open(TOOLS.halving.name)} ${ARROW_ON}</a></span>
</li>`
                : '';
        return html`<h3 class="road-all__era">${era.title}</h3>
<ol class="road-all__list">${rows}${next}</ol>`;
    });
    return html`<details id="road-all" class="road-all">
    <summary class="road-all__summary"><span class="road-all__name">${ROAD_TEXT.all(ROAD_STEPS.length)}</span> <span class="road-all__hint">${ROAD_TEXT.allHint}</span></summary>
    ${eras}
</details>`;
}
