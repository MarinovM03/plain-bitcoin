import { powerData } from '../data/power.ts';
import type { PriceQuote } from '../data/price.ts';
import type { SceneData } from '../gauges/types.ts';
import type { MachineId, MachineInputs, View } from '../hero/bus.ts';
import { melt } from '../model/melt.ts';
import { purchasingPower, sortedMonths } from '../model/power.ts';
import { SATS_PER_BTC } from '../model/supply.ts';
import type { ToolId } from '../tools/index.ts';
import { formatMoney } from '../util/format.ts';
import { SAMPLE_PARTS } from './address-view.ts';
import { HOME } from './copy.ts';
import { QUANTUM_TEXT } from './copy-quantum.ts';
import { roadScene, roadTrail } from './copy-road.ts';

const PLAN_MONTHS = 72;
const YEAR_MONTHS = 13;

export interface YoursReadings {
    quote(): PriceQuote;
    chart(data: SceneData): void;
    scene<K extends MachineId>(id: K, input: MachineInputs[K]): View<K> | null;
    setFact(id: ToolId, text: string): void;
}

export interface Yours {
    /** The kept stack in sats, or null to show the page's own example. */
    held(sats: number | null): void;
    priced(): void;
}

const monthStart = (month: string) => Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1);

/** The home preview of a buying plan: the tile's own amount every month for six years, at month-end closes. */
function monthlyPlan(months: readonly string[], closes: Readonly<Record<string, number>>) {
    const t: number[] = [];
    const value: number[] = [];
    const invested: number[] = [];
    let coins = 0;
    for (const [i, month] of months.entries()) {
        const close = closes[month] ?? 0;
        if (close > 0) coins += HOME.facts.dca.amount / close;
        t.push(monthStart(month));
        value.push(coins * close);
        invested.push((i + 1) * HOME.facts.dca.amount);
    }
    return { t, value, invested };
}

/**
 * The Your bitcoin tiles, loaded after first paint: their charts and scenes are drawn from bundled prices and copy,
 * so none of it weighs on the first load.
 */
export function mountYours(read: YoursReadings): Yours {
    const data = powerData('USD');
    const months = sortedMonths(data.closes);
    const yearCloses = months.slice(-YEAR_MONTHS).map((month) => [month, data.closes[month] ?? 0] as const);
    let stackSats: number = HOME.facts.stack.sats;

    read.scene('tray', {
        chars: SAMPLE_PARTS.text,
        roles: SAMPLE_PARTS.roles,
        state: 'valid',
        suspect: null,
        checksumBad: false,
    });
    read.chart({ id: 'address', ...SAMPLE_PARTS, state: 'valid', suspect: null, checksumBad: false });
    read.scene('vault', { state: 'hidden' });
    read.chart({ id: 'quantum', state: 'hidden', labels: QUANTUM_TEXT.picture });
    const road = roadScene(Date.now(), null);
    read.chart(road);
    read.scene('trail', roadTrail(road));

    const plan = monthlyPlan(months.slice(-PLAN_MONTHS), data.closes);
    read.chart({ id: 'dca', fiat: 'USD', worth: '', alt: '', lump: [], ...plan });
    read.scene('columns', { t: plan.t, invested: plan.invested, worth: plan.value });

    const kept = melt(HOME.facts.power.amount, HOME.facts.power.year, data.cpi);
    if (kept.ok) read.setFact('power', formatMoney(kept.result.buysNow, 'USD'));
    read.scene('shelf', { kept: kept.ok ? Math.min(1, kept.result.buysNow / HOME.facts.power.amount) : 1 });
    // Bitcoin has no close before mid-2010, so the tile's year starts at its first close.
    const asked = `${HOME.facts.power.year}-01`;
    const start = months[0] && months[0] > asked ? months[0] : asked;
    const power = purchasingPower(HOME.facts.power.amount, start, data);
    if (power.ok) read.chart({ id: 'power', cash: power.result.amount, bitcoin: power.result.btcValueNow });

    const safe = read.scene('safe', { sats: stackSats });

    /** The stack tile: the kept stack, or the page's own example, valued at each month-end close and today. */
    function drawStack(): void {
        const t: number[] = [];
        const value: number[] = [];
        for (const [month, close] of yearCloses) {
            if (!(close > 0)) continue;
            t.push(monthStart(month));
            value.push((stackSats / SATS_PER_BTC) * close);
        }
        t.push(Date.now());
        value.push((stackSats / SATS_PER_BTC) * read.quote().value.usd);
        read.chart({ id: 'stack', fiat: 'USD', worth: '', alt: '', t, value, invested: [], lump: [] });
        safe?.set({ sats: stackSats });
    }
    drawStack();

    return {
        held(sats) {
            stackSats = sats ?? HOME.facts.stack.sats;
            drawStack();
        },
        priced: drawStack,
    };
}
