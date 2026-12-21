import type { PriceQuote } from '../data/price.ts';
import type { DcaMarks, SceneData } from '../gauges/types.ts';
import type { Address } from '../model/address.ts';
import { type BlockFacts, bandSquares, feeBands, squaresFor } from '../model/block.ts';
import { btcText, type Conversion, type FiatUnit, type Unit } from '../model/convert.ts';
import type { DcaResult } from '../model/dca.ts';
import type { DifficultyClock } from '../model/difficulty.ts';
import type { FeeCost, PaymentType } from '../model/fees.ts';
import type { HalvingClock } from '../model/halving.ts';
import {
    baseline,
    type Change,
    change,
    type Holding,
    type HoldingFiat,
    priceIn,
    type ValueSeries,
    worth,
} from '../model/holding.ts';
import type { PowerResult } from '../model/power.ts';
import type { KeyState } from '../model/quantum.ts';
import { MAX_SUPPLY, SATS_PER_BTC, type Supply, supplyAt, TARGET_BLOCK_SECONDS } from '../model/supply.ts';
import { maskTxid } from '../model/tx.ts';
import { type DCA, FEES, SHARE, type STACK } from '../ui/copy.ts';
import { ADDRESS_TEXT } from '../ui/copy-address.ts';
import { BLOCK_TEXT } from '../ui/copy-block.ts';
import { CONVERT_TEXT } from '../ui/copy-convert.ts';
import { DCA_TEXT } from '../ui/copy-dca.ts';
import { DIFFICULTY_TEXT } from '../ui/copy-difficulty.ts';
import { FEES_TEXT } from '../ui/copy-fees.ts';
import { POSTCARD } from '../ui/copy-postcard.ts';
import { POWER_TEXT } from '../ui/copy-power.ts';
import { QUANTUM_TEXT } from '../ui/copy-quantum.ts';
import { STACK_TEXT } from '../ui/copy-stack.ts';
import {
    type Fiat,
    formatAge,
    formatAmount,
    formatBtcAmount,
    formatBtcExact,
    formatDay,
    formatFiatPrecise,
    formatMinutes,
    formatMoney,
    formatPercent,
    formatSats,
    formatShortDay,
    formatUtcClock,
    formatUtcStamp,
    formatWhole,
    isoDayMs,
} from '../util/format.ts';
import { monthKeyLabel } from '../util/month.ts';
import type { Postcard, PostcardTool } from './types.ts';

export const COMPOSE_LIMIT = 200;

/** plain-bitcoin-<tool>-<yyyy-mm-dd>.png, dated the day it was printed (UTC). */
export function postcardFileName(tool: PostcardTool, printedAt: number): string {
    return `plain-bitcoin-${tool}-${new Date(printedAt).toISOString().slice(0, 10)}.png`;
}

/**
 * The words that go with the image on X: the line of truth, the link back to this gauge and the handle. Never more
 * than 200 characters; a line that would overflow is cut at a word, never mid-number.
 */
export function composeText(postcard: Pick<Postcard, 'line' | 'route'>, site: string): string {
    const tail = ` ${site}/${postcard.route} ${SHARE.via}`;
    const room = COMPOSE_LIMIT - tail.length;
    let line = postcard.line;
    if (line.length > room) {
        const cut = line.slice(0, room - 1);
        line = `${cut.slice(0, Math.max(0, cut.lastIndexOf(' ')))}…`;
    }
    return `${line}${tail}`;
}

/** A typed address is never printed in full: its first and last four characters only. */
export function maskAddress(text: string): string {
    return text.length <= 10 ? text : `${text.slice(0, 4)}…${text.slice(-4)}`;
}

function card(parts: Omit<Postcard, 'alt'>): Postcard {
    return { ...parts, alt: `${parts.number}. ${parts.line} ${parts.source}` };
}

export interface PowerText {
    headline: string;
    bitcoin: string;
    asOf: string;
    cashValue: string;
    cashNote: string;
    bitcoinValue: string;
    bitcoinNote: string;
    path: string;
    postcard: Postcard;
}

function pathLine(result: PowerResult, currency: Fiat, amount: string): string {
    if (result.worst === null) return POWER_TEXT.noPath;
    const money = (value: number) => formatMoney(value, currency);
    const { fall, worst } = result;
    const fallLine =
        fall === null || formatPercent(result.maxDrawdown) === '0%'
            ? POWER_TEXT.pathNoFall
            : POWER_TEXT.pathFall(
                  formatPercent(result.maxDrawdown),
                  money(fall.peak.value),
                  monthKeyLabel(fall.peak.month),
                  money(fall.trough.value),
                  monthKeyLabel(fall.trough.month),
              );
    const belowLine =
        result.monthsBelow === 0
            ? POWER_TEXT.pathNeverBelow(amount)
            : POWER_TEXT.pathBelow(result.monthsBelow, amount, money(worst.value), monthKeyLabel(worst.month));
    return `${fallLine} ${belowLine}`;
}

/** `quote` is the price the bitcoin was valued at, when that came after the last monthly close. */
export function powerText(result: PowerResult, currency: Fiat, quote: PriceQuote | null = null): PowerText {
    const priced = result.pricedAt !== null && quote !== null ? quote : null;
    const amount = formatAmount(result.amount, currency);
    const worth = formatMoney(result.equivalentNow, currency);
    const headline = POWER_TEXT.headline(amount, monthKeyLabel(result.start), worth);
    const bitcoinValue = formatMoney(result.btcValueNow, currency);
    return {
        headline,
        bitcoin: POWER_TEXT.bitcoin(bitcoinValue, formatBtcAmount(result.btc)),
        asOf: priced
            ? POWER_TEXT.asOfPriced(monthKeyLabel(result.cpiMonth, 'short'), priced.source, formatUtcClock(priced.asOf))
            : POWER_TEXT.asOf(monthKeyLabel(result.priceMonth)),
        cashValue: amount,
        cashNote: POWER_TEXT.buysThen(formatMoney(result.cashBuysNow, currency)),
        bitcoinValue,
        bitcoinNote: POWER_TEXT.buysThen(formatMoney(result.btcRealNow, currency)),
        path: pathLine(result, currency, amount),
        postcard: card({
            tool: 'power',
            route: 'power',
            kicker: priced
                ? POSTCARD.power.kickerPriced(formatShortDay(priced.asOf))
                : POSTCARD.power.kicker(monthKeyLabel(result.priceMonth, 'short')),
            number: worth,
            line: POSTCARD.power.line(headline, bitcoinValue),
            source: priced
                ? POSTCARD.power.sourcePriced(
                      POWER_TEXT.cpiShort[currency],
                      monthKeyLabel(result.cpiMonth, 'short'),
                      priced.source,
                  )
                : POSTCARD.power.source(
                      POWER_TEXT.cpiShort[currency],
                      monthKeyLabel(result.cpiMonth, 'short'),
                      monthKeyLabel(result.priceMonth, 'short'),
                  ),
            signature: {
                kind: 'columns',
                cash: result.amount,
                bitcoin: result.btcValueNow,
                cashLabel: amount,
                bitcoinLabel: bitcoinValue,
            },
        }),
    };
}

export function priceLabel(quote: PriceQuote): string {
    if (quote.source === 'last close') return CONVERT_TEXT.lastClose(formatShortDay(quote.asOf));
    const stamp = formatUtcStamp(quote.asOf);
    return quote.stale ? CONVERT_TEXT.notUpdating(quote.source, stamp) : CONVERT_TEXT.live(quote.source, stamp);
}

export interface ConvertText {
    headline: string;
    figure: string;
    detail: string;
    postcard: Postcard;
}

/** The answer in words. `currency` is the money picked on the page; without a euro price it falls back to dollars. */
export function convertText(unit: Unit, conversion: Conversion, quote: PriceQuote, currency: FiatUnit): ConvertText {
    const { sats, fiat } = conversion;
    const money: FiatUnit = currency === 'eur' && fiat.eur === null ? 'usd' : currency;
    const words: Record<Unit, string> = {
        sats: formatSats(sats),
        btc: `${btcText(sats)} BTC`,
        gbp: formatFiatPrecise(fiat.gbp, 'GBP'),
        usd: formatFiatPrecise(fiat.usd, 'USD'),
        eur: fiat.eur === null ? '' : formatFiatPrecise(fiat.eur, 'EUR'),
    };
    const typedMoney = unit !== 'sats' && unit !== 'btc';
    const target: Unit = typedMoney ? 'sats' : money;
    const other: Unit = typedMoney ? 'btc' : unit === 'sats' ? 'btc' : 'sats';
    const headline = CONVERT_TEXT.headline(words[unit], words[target]);
    return {
        headline,
        figure: words[target],
        detail: CONVERT_TEXT.detail(words[other]),
        postcard: card({
            tool: 'convert',
            route: 'convert',
            kicker: POSTCARD.convert.kicker(words[unit]),
            number: words[target],
            line: `${headline}.`,
            source: POSTCARD.convert.source(priceLabel(quote)),
            signature: { kind: 'cells', sats },
        }),
    };
}

export interface DcaText {
    headline: string;
    detail: string;
    asOf: string;
    rows: Record<keyof typeof DCA.rows, string>;
    notes: string[];
    chartAlt: string;
    postcard: Postcard;
}

function fallPercent(result: DcaResult): string | null {
    const percent = formatPercent(result.drawdown);
    return result.fall === null || percent === '0%' ? null : percent;
}

/** `quote` is the price the answer was valued at, when that came after the last close. */
export function dcaText(result: DcaResult, currency: Fiat, marks: DcaMarks, quote: PriceQuote | null = null): DcaText {
    const money = (value: number) => formatMoney(value, currency);
    const day = (iso: string) => formatDay(isoDayMs(iso));
    const shortDay = (iso: string) => formatShortDay(isoDayMs(iso));
    const amount = formatAmount(result.amount, currency);
    const invested = money(result.invested);
    const worth = money(result.valueNow);
    const lump = money(result.lumpSum.valueNow);
    const buys = DCA_TEXT.buys(result.buys);
    const since = monthKeyLabel(result.start.slice(0, 7), 'short');
    const headline = DCA_TEXT.headline(amount, DCA_TEXT.every[result.frequency], since, worth);
    const fall = fallPercent(result);
    const percent = `${result.feePercent}%`;
    const fees = result.feePercent > 0 ? DCA_TEXT.feesPaid(percent, money(result.fees)) : DCA_TEXT.feesNone;
    const notes = [fees, ...(result.clamped ? [DCA_TEXT.clamped(day(result.start))] : []), DCA_TEXT.lumpNote];
    const priced = result.pricedAt !== null && quote !== null ? quote : null;
    const feeNote = result.feePercent > 0 ? POSTCARD.dca.fees(percent) : POSTCARD.dca.noFees;
    return {
        headline,
        detail: DCA_TEXT.detail(invested, buys, formatBtcExact(result.sats)),
        asOf: priced ? DCA_TEXT.asOfPriced(priced.source, formatUtcClock(priced.asOf)) : DCA_TEXT.asOf(day(result.end)),
        rows: {
            invested,
            bought: formatBtcExact(result.sats),
            worth,
            average: DCA_TEXT.perBtc(money(result.averageCost)),
            buys: DCA_TEXT.buysRange(buys, shortDay(result.start), shortDay(result.lastBuy)),
            fall:
                fall === null || result.fall === null
                    ? DCA_TEXT.noFall
                    : DCA_TEXT.fall(
                          fall,
                          money(result.fall.peak.value),
                          shortDay(result.fall.peak.day),
                          money(result.fall.trough.value),
                          shortDay(result.fall.trough.day),
                      ),
            lump: DCA_TEXT.lump(lump, formatBtcExact(result.lumpSum.sats), shortDay(result.start)),
        },
        notes,
        chartAlt: `${DCA_TEXT.chartAlt(worth, invested)}${marks.lump.length > 0 ? DCA_TEXT.chartAltLump(lump) : ''}`,
        postcard: card({
            tool: 'dca',
            route: 'dca',
            kicker: POSTCARD.dca.kicker(
                result.pricedAt === null ? shortDay(result.end) : formatShortDay(result.pricedAt),
            ),
            number: worth,
            line: POSTCARD.dca.line(amount, DCA_TEXT.every[result.frequency], since, worth),
            source: priced
                ? POSTCARD.dca.sourcePriced(shortDay(result.end), priced.source, feeNote)
                : POSTCARD.dca.source(shortDay(result.end), feeNote),
            signature: { kind: 'lines', ...marks },
        }),
    };
}

export interface LeftReading {
    supply: Supply;
    /** The API that answered, or null for an estimate from the schedule. */
    api: string | null;
    checkedAt: number;
}

export function leftPostcard({ supply, api, checkedAt }: LeftReading): Postcard {
    const height = `${formatWhole(supply.height)}${api ? '' : POSTCARD.estimated}`;
    return card({
        tool: 'left',
        route: 'left',
        kicker: POSTCARD.left.kicker(height),
        number: formatBtcExact(supply.left),
        line: POSTCARD.left.line(formatWhole(Math.floor(supply.left / SATS_PER_BTC))),
        source: api ? POSTCARD.left.source(height, api, formatUtcStamp(checkedAt)) : POSTCARD.left.estimate(height),
        signature: { kind: 'supply', issued: supply.issued, max: MAX_SUPPLY },
    });
}

export interface TodayReading {
    height: number;
    usd: number;
    /** What a usual payment costs for the next block, as the strip shows it, or null before the fee rates load. */
    fee: string | null;
    readAt: number;
}

/** The home strip as one postcard, made to post once a day. Only ever printed from live readings. */
export function todayPostcard({ height, usd, fee, readAt }: TodayReading): Postcard {
    const supply = supplyAt(height);
    return card({
        tool: 'home',
        route: '',
        kicker: POSTCARD.today.kicker(formatShortDay(readAt)),
        number: POSTCARD.today.number(formatMoney(usd, 'USD')),
        line: POSTCARD.today.line(
            formatWhole(height),
            fee,
            formatWhole(supply.blocksToHalving),
            formatWhole(Math.floor(supply.left / SATS_PER_BTC)),
        ),
        source: POSTCARD.today.source(formatUtcStamp(readAt)),
        signature: { kind: 'supply', issued: supply.issued, max: MAX_SUPPLY },
    });
}

export interface MinerReading {
    height: number;
    tries: number;
    best: number;
    needed: number;
    /** When the header was read live, or null for the saved one. */
    readAt: number | null;
    savedOn: string;
}

export function minerPostcard(reading: MinerReading): Postcard {
    const height = formatWhole(reading.height);
    const best = String(reading.best);
    const needed = String(reading.needed);
    return card({
        tool: 'miner',
        route: 'miner',
        kicker: POSTCARD.miner.kicker(height),
        number: POSTCARD.miner.number(best),
        line: POSTCARD.miner.line(formatWhole(reading.tries), height, best, needed),
        source:
            reading.readAt === null
                ? POSTCARD.miner.sourceSaved(reading.savedOn)
                : POSTCARD.miner.source(formatUtcStamp(reading.readAt)),
        signature: { kind: 'well', best: reading.best, needed: reading.needed },
    });
}

export interface HalvingReading {
    clock: HalvingClock;
    height: number;
    live: boolean;
    checkedAt: number;
}

export function halvingPostcard({ clock, height, live, checkedAt }: HalvingReading): Postcard {
    const at = `${formatWhole(height)}${live ? '' : POSTCARD.estimated}`;
    const blocks = formatWhole(clock.blocks);
    return card({
        tool: 'halving',
        route: 'halving',
        kicker: POSTCARD.halving.kicker(at),
        number: POSTCARD.halving.number(blocks),
        line: POSTCARD.halving.line(
            blocks,
            formatBtcExact(clock.reward),
            formatBtcExact(clock.nextReward),
            formatShortDay(clock.estimatedAt),
        ),
        source: live ? POSTCARD.halving.source(at, formatUtcStamp(checkedAt)) : POSTCARD.halving.estimate(at),
        signature: { kind: 'supply', issued: supplyAt(height).issued, max: MAX_SUPPLY },
    });
}

export interface TxReading {
    txid: string;
    rate: number;
    place: string;
    confirmedIn: number | null;
    confirmations: number;
    readAt: number;
    floors: readonly number[];
    slab: number | null;
}

export function txPostcard(reading: TxReading): Postcard {
    const rate = reading.rate.toLocaleString('en-GB', { maximumFractionDigits: 1 });
    return card({
        tool: 'tx',
        route: 'tx',
        kicker: POSTCARD.tx.kicker(maskTxid(reading.txid)),
        number: POSTCARD.tx.number(rate),
        line:
            reading.confirmedIn === null
                ? POSTCARD.tx.waiting(rate, reading.place)
                : POSTCARD.tx.confirmed(formatWhole(reading.confirmedIn), formatWhole(reading.confirmations)),
        source: POSTCARD.tx.source(formatUtcStamp(reading.readAt)),
        signature: {
            kind: 'queue',
            floors: [...reading.floors],
            slab: reading.confirmedIn === null ? reading.slab : 0,
        },
    });
}

export interface FeesReading {
    type: PaymentType;
    vbytes: number;
    costs: readonly FeeCost[];
    height: number;
    readAt: number;
}

export interface FeesText {
    figure: string;
    headline: string;
    detail: string;
    /** One line per wait for the table: rate, sats and money. */
    rows: { name: string; value: string; sats: number; line: string }[];
    postcard: Postcard;
}

export function rateText(rate: number): string {
    return rate.toLocaleString('en-GB', { maximumFractionDigits: rate < 10 ? 2 : 0 });
}

export function feesText(reading: FeesReading): FeesText | null {
    const next = reading.costs[0];
    const last = reading.costs.at(-1);
    if (!next || !last) return null;
    const type = FEES.types[reading.type];
    const money = (cost: FeeCost) => (cost.money === null ? null : formatFiatPrecise(cost.money, 'USD'));
    const sats = (cost: FeeCost) => formatWhole(cost.sats);
    const nextMoney = money(next);
    const lastMoney = money(last);
    const rows = reading.costs.map((cost) => {
        const priced = money(cost);
        const value = priced === null ? `${sats(cost)} sats` : `${priced} · ${sats(cost)} sats`;
        return {
            name: FEES.speeds[cost.speed],
            value,
            sats: cost.sats,
            line: `${rateText(cost.rate)} sat/vB · ${value}`,
        };
    });
    const wait = lastMoney === null ? FEES_TEXT.waitNoPrice(sats(last)) : FEES_TEXT.wait(sats(last), lastMoney);
    return {
        figure: nextMoney ?? `${sats(next)} sats`,
        headline:
            nextMoney === null
                ? FEES_TEXT.headlineNoPrice(type, sats(next))
                : FEES_TEXT.headline(type, sats(next), nextMoney),
        detail: FEES_TEXT.detail(rateText(next.rate), formatWhole(reading.vbytes), wait),
        rows,
        postcard: card({
            tool: 'fees',
            route: 'fees',
            kicker: POSTCARD.fees.kicker(formatWhole(reading.height)),
            number: nextMoney ?? `${sats(next)} sats`,
            line: POSTCARD.fees.line(type, sats(next), nextMoney ?? `${sats(next)} sats`),
            source: POSTCARD.fees.source(formatUtcStamp(reading.readAt)),
            signature: { kind: 'fees', rows: rows.map(({ name, value, sats: cost }) => ({ name, value, sats: cost })) },
        }),
    };
}

export interface StackReading {
    sats: number;
    unit: 'btc' | 'sats';
    fiat: HoldingFiat;
    quote: PriceQuote;
    /** The last year of daily closes as worth, ending at the price now; null until the history loads. */
    series: ValueSeries | null;
    closesTo: string | null;
    holding: Holding | null;
}

export interface StackText {
    figure: string;
    headline: string;
    detail: string;
    rows: Record<keyof typeof STACK.rows, string> | null;
    chart: DcaMarks | null;
    chartAlt: string;
    postcard: Postcard;
}

export function percentText(fraction: number): string {
    return `${Math.abs(fraction * 100).toLocaleString('en-GB', { maximumFractionDigits: 1 })}%`;
}

/** A move in words: up or down, the money and the share. Under a cent is no change. */
export function moveText(move: Change, fiat: HoldingFiat): string {
    if (Math.abs(move.money) < 0.005) return STACK_TEXT.flat;
    const money = formatFiatPrecise(Math.abs(move.money), fiat);
    return move.money > 0
        ? STACK_TEXT.up(money, percentText(move.fraction))
        : STACK_TEXT.down(money, percentText(move.fraction));
}

function sinceText(reading: StackReading, price: number): string {
    const { holding } = reading;
    if (!holding) return STACK_TEXT.notKeptDetail;
    const from = baseline(holding);
    const move = moveText(change(reading.sats, priceIn(from.mark, reading.fiat), price), reading.fiat);
    const day = formatShortDay(from.mark.at);
    return from.since === 'visit' ? STACK_TEXT.sinceVisit(move, day) : STACK_TEXT.sinceSaved(move, day);
}

export function stackText(reading: StackReading): StackText {
    const { sats, fiat, quote, series } = reading;
    const price = fiat === 'GBP' ? quote.value.gbp : quote.value.usd;
    const amount = reading.unit === 'sats' ? formatSats(sats) : formatBtcExact(sats);
    const worthNow = formatFiatPrecise(worth(sats, price), fiat);
    const headline = STACK_TEXT.headline(amount, worthNow);
    const points = series?.value.length ?? 0;
    let rows: StackText['rows'] = null;
    let yearAgo: string | null = null;
    if (series && points > 1) {
        const money = (i: number) => formatFiatPrecise(series.value[i] ?? 0, fiat);
        const day = (i: number) => formatShortDay(series.t[i] ?? 0);
        let high = 0;
        let low = 0;
        for (let i = 0; i < points - 1; i += 1) {
            if ((series.value[i] ?? 0) > (series.value[high] ?? 0)) high = i;
            if ((series.value[i] ?? 0) < (series.value[low] ?? 0)) low = i;
        }
        yearAgo = money(0);
        rows = {
            yearAgo: STACK_TEXT.rowValue(yearAgo, day(0)),
            high: STACK_TEXT.rowValue(money(high), day(high)),
            low: STACK_TEXT.rowValue(money(low), day(low)),
        };
    }
    const chart = series && points > 1 ? { t: series.t, value: series.value, invested: [], lump: [] } : null;
    const chartAlt = yearAgo ? `${amount}: ${yearAgo} a year ago, ${worthNow} now.` : headline;
    const asOf = reading.closesTo ?? formatShortDay(quote.asOf);
    return {
        figure: worthNow,
        headline,
        detail: sinceText(reading, price),
        rows,
        chart,
        chartAlt,
        postcard: card({
            tool: 'stack',
            route: 'stack',
            kicker: POSTCARD.stack.kicker(formatShortDay(quote.asOf)),
            number: worthNow,
            line: POSTCARD.stack.line(amount, worthNow, yearAgo),
            source: POSTCARD.stack.source(priceLabel(quote), asOf),
            signature: chart ? { kind: 'lines', ...chart } : { kind: 'cells', sats },
        }),
    };
}

export interface AddressText {
    headline: string;
    detail: string;
    postcard: Postcard;
}

export function addressText(address: Address, sample: boolean): AddressText {
    const headline = ADDRESS_TEXT.headline(ADDRESS_TEXT.types[address.type]);
    const detail = ADDRESS_TEXT.detail(
        ADDRESS_TEXT.networks[address.network],
        ADDRESS_TEXT.encodings[address.encoding],
    );
    const figure = ADDRESS_TEXT.figures[address.type];
    return {
        headline,
        detail,
        postcard: card({
            tool: 'address',
            route: 'address',
            kicker: POSTCARD.address.kicker(ADDRESS_TEXT.encodings[address.encoding]),
            number: figure,
            line: POSTCARD.address.line(figure, ADDRESS_TEXT.networks[address.network]),
            source: ADDRESS_TEXT.cardSource(ADDRESS_TEXT.specs[address.encoding]),
            signature: {
                kind: 'stamp',
                type: figure,
                encoding: ADDRESS_TEXT.encodings[address.encoding],
                shown: sample ? address.text : maskAddress(address.text),
            },
        }),
    };
}

export interface BlockReading {
    facts: BlockFacts;
    api: string;
    readAt: number;
    now: number;
    usd: number | null;
}

export interface BlockText {
    figure: string;
    unit: string;
    headline: string;
    /** The pool and the age as the headline writes them, so the page can mark them inside it. */
    pool: string | null;
    age: string | null;
    detail: string;
    rows: { label: string; value: string }[];
    gauge: Extract<SceneData, { id: 'block' }>;
    caption: string;
    postcard: Postcard;
}

export function blockText(reading: BlockReading): BlockText {
    const facts = reading.facts;
    const height = formatWhole(facts.height);
    const age = facts.time === null ? null : BLOCK_TEXT.ago(formatMinutes(reading.now / 1000 - facts.time));
    const figure = facts.txCount === null ? '—' : formatWhole(facts.txCount);
    const unit = BLOCK_TEXT.unit(facts.txCount ?? 0);
    const headline = BLOCK_TEXT.headline(height, facts.txCount === null ? null : `${figure} ${unit}`, facts.pool, age);
    const newCoins = formatBtcExact(facts.newCoins);
    const fees = facts.fees === null ? null : formatBtcExact(facts.fees);
    const share = facts.feeShare === null ? null : percentText(facts.feeShare);
    const feesMoney =
        facts.fees === null || reading.usd === null
            ? null
            : formatFiatPrecise((facts.fees / SATS_PER_BTC) * reading.usd, 'USD');
    const rate = (value: number) => BLOCK_TEXT.rate(rateText(value));
    const range = facts.feeRange;
    const low = range?.[0];
    const high = range?.at(-1);
    const unknown = BLOCK_TEXT.unknown;
    const rows = [
        { label: BLOCK_TEXT.rows.height, value: height },
        {
            label: BLOCK_TEXT.rows.found,
            value: facts.time === null ? unknown : formatUtcStamp(facts.time * 1000),
        },
        { label: BLOCK_TEXT.rows.pool, value: facts.pool ?? (facts.fees === null ? unknown : BLOCK_TEXT.poolUnknown) },
        { label: BLOCK_TEXT.rows.txs, value: facts.txCount === null ? unknown : formatWhole(facts.txCount) },
        {
            label: BLOCK_TEXT.rows.size,
            value: facts.size === null ? unknown : BLOCK_TEXT.size((facts.size / 1_000_000).toFixed(2)),
        },
        {
            label: BLOCK_TEXT.rows.full,
            value: facts.fullness === null ? unknown : BLOCK_TEXT.full(percentText(facts.fullness)),
        },
        { label: BLOCK_TEXT.rows.reward, value: facts.reward === null ? unknown : formatBtcExact(facts.reward) },
        { label: BLOCK_TEXT.rows.newCoins, value: newCoins },
        {
            label: BLOCK_TEXT.rows.fees,
            value: fees === null || share === null ? unknown : `${fees} · ${BLOCK_TEXT.share(share)}`,
        },
        { label: BLOCK_TEXT.rows.median, value: facts.medianFee === null ? unknown : rate(facts.medianFee) },
        {
            label: BLOCK_TEXT.rows.range,
            value: low === undefined || high === undefined ? unknown : BLOCK_TEXT.range(rateText(low), rateText(high)),
        },
    ];
    const { per, squares } = squaresFor(facts.txCount ?? 0);
    const bands = facts.feeShare === null ? null : feeBands(range);
    const said = BLOCK_TEXT.squares(per);
    return {
        figure,
        unit,
        headline,
        pool: facts.pool,
        age,
        detail:
            facts.reward === null || fees === null
                ? BLOCK_TEXT.detailNoFees(newCoins)
                : BLOCK_TEXT.detail(formatBtcExact(facts.reward), newCoins, fees, feesMoney),
        rows,
        gauge: {
            id: 'block',
            squares,
            bands: bands ? bandSquares(squares, bands) : null,
            newCoins: facts.newCoins,
            fees: facts.fees,
            labels: {
                key: BLOCK_TEXT.labels.key,
                bands: (bands ?? []).map((band, i) => ({
                    name: BLOCK_TEXT.labels.bands[i] ?? '',
                    rates: BLOCK_TEXT.labels.rates(rateText(band.low), rateText(band.high)),
                })),
                reward: BLOCK_TEXT.labels.reward,
                rewardValue: facts.reward === null ? newCoins : formatBtcExact(facts.reward),
                newCoins: BLOCK_TEXT.labels.newCoins(newCoins),
                fees: fees === null ? BLOCK_TEXT.labels.feesUnknown : BLOCK_TEXT.labels.fees(fees),
            },
        },
        caption:
            share === null
                ? BLOCK_TEXT.captionNoFees(said)
                : bands
                  ? BLOCK_TEXT.caption(said, share)
                  : BLOCK_TEXT.captionNoRates(said, share),
        postcard: card({
            tool: 'block',
            route: 'block',
            kicker: POSTCARD.block.kicker(height),
            number: `${figure} ${unit}`,
            line: POSTCARD.block.line(headline, share),
            source: POSTCARD.block.source(reading.api, formatUtcStamp(reading.readAt)),
            signature:
                squares === 0
                    ? { kind: 'blank' }
                    : {
                          kind: 'block',
                          squares,
                          bands: bands ? bandSquares(squares, bands) : null,
                          newCoins: facts.newCoins,
                          fees: facts.fees,
                          newLabel: BLOCK_TEXT.labels.newCoins(newCoins),
                          feesLabel: fees === null ? BLOCK_TEXT.labels.feesUnknown : BLOCK_TEXT.labels.fees(fees),
                      },
        }),
    };
}

export interface DifficultyReadingText {
    clock: DifficultyClock;
    height: number;
    api: string;
    readAt: number;
}

export interface DifficultyText {
    figure: string;
    unit: string;
    headline: string;
    detail: string;
    rows: { label: string; value: string }[];
    gauge: Extract<SceneData, { id: 'difficulty' }>;
    caption: string;
    postcard: Postcard;
}

/** A change in percent with its sign, as a number: "−9.0%", "+7.6%". */
export function signedPercent(percent: number): string {
    const sign = percent > 0.05 ? '+' : percent < -0.05 ? '−' : '';
    return `${sign}${Math.abs(percent).toFixed(1)}%`;
}

/** Until this many blocks into a period, mempool.space's estimate also counts blocks from before it. */
const EARLY_BLOCKS = 503;

function paceText(change: number, averageSeconds: number, found: number): string {
    const average = formatAge(averageSeconds);
    const size = `${Math.abs(change).toFixed(1)}%`;
    const steady = Math.abs(change) < 0.05;
    const lead = TARGET_BLOCK_SECONDS - averageSeconds;
    if (!steady && lead * change >= 0)
        return change < 0 ? DIFFICULTY_TEXT.slower(average, size) : DIFFICULTY_TEXT.faster(average, size);
    if (found > EARLY_BLOCKS || (steady && Math.abs(lead) < 3)) return DIFFICULTY_TEXT.steady(average);
    const outlook = steady ? DIFFICULTY_TEXT.outlookSame : DIFFICULTY_TEXT.outlook(size, change < 0);
    return DIFFICULTY_TEXT.mixed(average, lead > 0, outlook);
}

export function difficultyText(reading: DifficultyReadingText): DifficultyText {
    const { clock } = reading;
    const blocks = formatWhole(clock.blocks);
    const date = formatShortDay(clock.estimatedAt);
    const live = clock.change !== null && clock.averageSeconds !== null;
    const headline = DIFFICULTY_TEXT.headline(DIFFICULTY_TEXT.blocks(blocks, clock.blocks === 1), date);
    const change = clock.change === null ? null : signedPercent(clock.change);
    const average = clock.averageSeconds === null ? null : formatAge(clock.averageSeconds);
    const previous = clock.previousChange === null ? '' : DIFFICULTY_TEXT.previous(signedPercent(clock.previousChange));
    const unknown = DIFFICULTY_TEXT.unknown;
    const expected = clock.expected === null ? null : Math.round(clock.expected);
    const gap = expected === null ? 0 : expected - clock.found;
    return {
        figure: change ?? blocks,
        unit: change ? DIFFICULTY_TEXT.unitChange : DIFFICULTY_TEXT.unitBlocks(clock.blocks),
        headline,
        detail:
            clock.change !== null && clock.averageSeconds !== null
                ? `${paceText(clock.change, clock.averageSeconds, clock.found)}${previous}`
                : DIFFICULTY_TEXT.noReading,
        rows: [
            { label: DIFFICULTY_TEXT.rows.next, value: formatWhole(clock.nextHeight) },
            { label: DIFFICULTY_TEXT.rows.blocks, value: blocks },
            {
                label: DIFFICULTY_TEXT.rows.date,
                value: live ? formatShortDay(clock.estimatedAt) : DIFFICULTY_TEXT.dateEstimate(date),
            },
            {
                label: DIFFICULTY_TEXT.rows.found,
                value: DIFFICULTY_TEXT.found(formatWhole(clock.found), formatPercent(clock.progress)),
            },
            {
                label: DIFFICULTY_TEXT.rows.expected,
                value: expected === null ? unknown : DIFFICULTY_TEXT.expected(formatWhole(expected)),
            },
            { label: DIFFICULTY_TEXT.rows.average, value: average ?? unknown },
            { label: DIFFICULTY_TEXT.rows.change, value: change ?? unknown },
            {
                label: DIFFICULTY_TEXT.rows.previous,
                value: clock.previousChange === null ? unknown : signedPercent(clock.previousChange),
            },
        ],
        gauge: {
            id: 'difficulty',
            found: clock.found,
            expected,
            averageSeconds: clock.averageSeconds,
            labels: {
                found: DIFFICULTY_TEXT.labels.found(formatWhole(clock.found)),
                gap:
                    gap > 0
                        ? DIFFICULTY_TEXT.labels.behind(formatWhole(gap))
                        : gap < 0
                          ? DIFFICULTY_TEXT.labels.ahead(formatWhole(-gap))
                          : '',
                left: DIFFICULTY_TEXT.labels.left(
                    formatWhole(Math.max(0, 2016 - Math.max(clock.found, expected ?? 0))),
                ),
                pace: DIFFICULTY_TEXT.labels.pace,
                average: average ?? '',
                target: DIFFICULTY_TEXT.labels.target,
            },
        },
        caption: [
            DIFFICULTY_TEXT.caption,
            gap > 0 ? DIFFICULTY_TEXT.captionBehind : gap < 0 ? DIFFICULTY_TEXT.captionAhead : '',
            average === null ? '' : DIFFICULTY_TEXT.captionBar,
        ].join(''),
        postcard: card({
            tool: 'difficulty',
            route: 'difficulty',
            kicker: POSTCARD.difficulty.kicker(formatWhole(reading.height)),
            number: change ?? DIFFICULTY_TEXT.blocks(blocks, clock.blocks === 1),
            line: POSTCARD.difficulty.line(headline, change),
            source: POSTCARD.difficulty.source(reading.api, formatUtcStamp(reading.readAt), live),
            signature: { kind: 'epoch', found: clock.found, expected },
        }),
    };
}

export interface QuantumReading {
    state: Exclude<KeyState, 'unknown'>;
    /** The address type in plain words, e.g. "Taproot". The address itself never goes on the postcard. */
    type: string;
    checkedAt: number | null;
    /** The year the key went on chain, only when the address's first spend or first coins were read. */
    sinceYear: string | null;
}

export function quantumPostcard(reading: QuantumReading): Postcard {
    const labels = QUANTUM_TEXT.picture;
    const { state, sinceYear } = reading;
    return card({
        tool: 'quantum',
        route: 'quantum',
        kicker: POSTCARD.quantum.kicker(reading.type),
        number: QUANTUM_TEXT.figures[state],
        line:
            sinceYear !== null && state !== 'hidden'
                ? POSTCARD.quantum.lineSince[state](sinceYear)
                : POSTCARD.quantum.line[state],
        source: POSTCARD.quantum.source(reading.checkedAt === null ? null : formatUtcStamp(reading.checkedAt)),
        signature: {
            kind: 'keys',
            state,
            labels: { privateKey: labels.privateKey, publicKey: labels.publicKey, address: labels.address },
        },
    });
}

export interface RoadReading {
    date: string;
    side: 'before' | 'after' | 'same';
    /** The distance from the first block exactly as the page's big answer writes it. */
    age: string;
    eras: readonly number[];
    dots: readonly number[];
    you: number;
}

export function roadPostcard(reading: RoadReading): Postcard {
    const { date, age } = reading;
    const line =
        reading.side === 'same'
            ? POSTCARD.road.same(date)
            : reading.side === 'before'
              ? POSTCARD.road.before(date, age)
              : POSTCARD.road.after(date, age);
    return card({
        tool: 'road',
        route: 'road',
        kicker: POSTCARD.road.kicker(date),
        number: age,
        line,
        source: POSTCARD.road.source,
        signature: { kind: 'road', eras: reading.eras, dots: reading.dots, you: reading.you },
    });
}
