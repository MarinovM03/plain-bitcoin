import { SPEEDS } from '../model/fees.ts';
import { FEES } from './copy.ts';
import { FEES_TEXT } from './copy-fees.ts';
import { html, type SafeHtml } from './html.ts';
import { noteLine } from './output.ts';

/** The table of waits and the sum behind it. Below the fold, so it loads with the tool and not with the page. */
export function renderFeesTable(): SafeHtml {
    const rows = SPEEDS.map(
        (speed) => html`<div class="stat">
            <dt>${FEES.speeds[speed]}</dt>
            <dd id="fees-${speed}"></dd>
        </div>`,
    );
    return html`<section class="details" aria-labelledby="fees-table-label">
        <h2 id="fees-table-label" class="details__title">${FEES_TEXT.tableHeading}</h2>
        <dl class="stats">${rows}</dl>
    </section>
    <section class="details" aria-labelledby="fees-how-label">
        <h2 id="fees-how-label" class="details__title">${FEES_TEXT.howHeading}</h2>
        <p class="formula">${FEES_TEXT.formula}</p>
        ${noteLine(FEES_TEXT.caution)}
    </section>`;
}
