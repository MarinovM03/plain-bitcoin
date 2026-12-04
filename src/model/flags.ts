/**
 * A checklist for messages about bitcoin: each rule looks for one sign that scams share. A match is a reason to stop
 * and check, never proof; no match never means safe.
 */

export type FlagId =
    | 'asks-seed'
    | 'asks-key'
    | 'pay-to-unlock'
    | 'giveaway'
    | 'too-good'
    | 'recovery'
    | 'remote'
    | 'urgency'
    | 'fear'
    | 'support'
    | 'private-chat'
    | 'lookalike'
    | 'punycode'
    | 'shortener'
    | 'link'
    | 'address';

export type Severity = 'high' | 'medium' | 'low';

export interface Span {
    start: number;
    end: number;
}

export interface Flag {
    id: FlagId;
    severity: Severity;
    /** Where in the message the words that tripped it sit, in order. */
    spans: Span[];
}

/** Longer than any honest message needs; also keeps the checks quick on a phone. */
export const MAX_MESSAGE = 6000;
const SEED_RUN = 12;

interface Rule {
    id: FlagId;
    severity: Severity;
    pattern: RegExp;
}

const RULES: readonly Rule[] = [
    {
        id: 'asks-seed',
        severity: 'high',
        pattern:
            /\b(seed[ -]?phrase|seed words?|recovery[ -](phrase|words?|seed|sheet)|secret (recovery )?phrase|mnemonic|backup phrase|(12|24|twelve|twenty[ -]four)[ -]words?)\b/gi,
    },
    { id: 'asks-key', severity: 'high', pattern: /\b(private[ -]?keys?|xprv|wallet\.dat|keystore file)\b/gi },
    {
        id: 'pay-to-unlock',
        severity: 'high',
        pattern:
            /\b(pay|send|deposit)\b(?:[^.!?\n]|\.(?=\d)){0,40}\b(fee|tax|deposit|gas)\b(?:[^.!?\n]|\.(?=\d)){0,40}\b(withdraw|unlock|release|recover|activate|claim)\w*/gi,
    },
    {
        id: 'giveaway',
        severity: 'high',
        pattern:
            /\b(give ?away|giving away|double your|(send|deposit)\b(?:[^.!?\n]|\.(?=\d)){0,60}\b(get|receive)\b(?:[^.!?\n]|\.(?=\d)){0,30}\b(back|double|twice|2x)|2x (back|your)|free (btc|bitcoin|crypto))\b/gi,
    },
    {
        id: 'too-good',
        severity: 'high',
        pattern:
            /\b(guaranteed( returns?| profits?)?|risk[ -]free|no risk|\d+(\.\d+)?\s?% (a |per )?(day|daily|week|weekly)|passive income|doubles? in \d+)\b/gi,
    },
    {
        id: 'recovery',
        severity: 'high',
        pattern:
            /\b(recover(y)? (your |the )?(lost |stolen )?(funds|bitcoin|btc|crypto|coins)|get your (funds|bitcoin|money) back|fund recovery)\b/gi,
    },
    {
        id: 'remote',
        severity: 'high',
        pattern:
            /\b(anydesk|teamviewer|remote (access|desktop)|screen ?shar(e|ing)|install (this|the|our) (app|extension)|browser extension)\b/gi,
    },
    {
        id: 'urgency',
        severity: 'medium',
        pattern:
            /\b(urgent(ly)?|immediately|right now|act now|asap|last chance|final (notice|warning)|limited time|expires? (soon|today|in)|within (\d+|one|two|24|48) (minutes?|hours?|mins?))\b/gi,
    },
    {
        id: 'fear',
        severity: 'medium',
        pattern:
            /\b(suspended|locked|frozen|compromised|hacked|unauthori[sz]ed (access|login|transaction|activity)|security (alert|breach)|suspicious activity|legal action|verify your (wallet|account|identity|funds))\b/gi,
    },
    {
        id: 'support',
        severity: 'medium',
        pattern:
            /\b(support (team|agent|desk)|customer (service|support)|help ?desk|(official )?admin|moderator|technical support|account manager)\b/gi,
    },
    {
        id: 'private-chat',
        severity: 'medium',
        pattern:
            /\b(t\.me\/\S+|wa\.me\/\S+|telegram|whatsapp|(dm|message) (me|us)( on| in)?|contact (me|us) (on|via))\b/gi,
    },
];

/** Names scams borrow, each with the one address that is really theirs. */
const BRANDS: readonly { name: string; home: string }[] = [
    { name: 'ledger', home: 'ledger.com' },
    { name: 'trezor', home: 'trezor.io' },
    { name: 'coinbase', home: 'coinbase.com' },
    { name: 'binance', home: 'binance.com' },
    { name: 'kraken', home: 'kraken.com' },
    { name: 'metamask', home: 'metamask.io' },
    { name: 'electrum', home: 'electrum.org' },
    { name: 'sparrowwallet', home: 'sparrowwallet.com' },
    { name: 'exodus', home: 'exodus.com' },
    { name: 'bitbox', home: 'bitbox.swiss' },
    { name: 'blockstream', home: 'blockstream.com' },
    { name: 'mempool', home: 'mempool.space' },
    { name: 'plainbitcoin', home: 'plainbitcoin.org' },
];

const SHORTENERS = new Set([
    'bit.ly',
    'tinyurl.com',
    't.ly',
    'cutt.ly',
    'rebrand.ly',
    'is.gd',
    'shorturl.at',
    'ow.ly',
    'buff.ly',
    'rb.gy',
    'tiny.cc',
    'goo.gl',
]);

const LINK =
    /\b(?:https?:\/\/)?((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:xn--[a-z0-9-]+|[a-z]{2,24}))(?::\d+)?(?:\/[^\s<>"')]*)?/gi;
const ADDRESS = /\b(?:bc1[ac-hj-np-z02-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})\b/g;
/** File names and abbreviations that look like domains but are not links. */
const NOT_HOSTS = /\.(?:dat|txt|pdf|png|jpe?g|exe|zip)$/i;
const LOOKALIKE_DIGITS: Record<string, string> = { '0': 'o', '1': 'l', '3': 'e', '4': 'a', '5': 's', '7': 't' };

function spansOf(text: string, pattern: RegExp): Span[] {
    const spans: Span[] = [];
    for (const match of text.matchAll(pattern)) {
        const start = match.index ?? 0;
        spans.push({ start, end: start + match[0].length });
    }
    return spans;
}

function registrable(host: string): string {
    return host.split('.').slice(-2).join('.');
}

function borrowsName(host: string): boolean {
    const plain = host
        .toLowerCase()
        .replace(/[0134578]/g, (digit) => LOOKALIKE_DIGITS[digit] ?? digit)
        .replace(/-/g, '');
    return BRANDS.some(
        (brand) => plain.includes(brand.name) && host !== brand.home && !host.endsWith(`.${brand.home}`),
    );
}

/** Every link-like address in the text, sorted into the kinds the checklist cares about. */
function linkFlags(text: string): Flag[] {
    const found: Record<'lookalike' | 'punycode' | 'shortener' | 'link', Span[]> = {
        lookalike: [],
        punycode: [],
        shortener: [],
        link: [],
    };
    for (const match of text.matchAll(LINK)) {
        const written = match[1] ?? '';
        const host = written.toLowerCase();
        if (NOT_HOSTS.test(host) || /^\d+(\.\d+)*$/.test(host)) continue;
        // Without a scheme, capitals mean two sentences run together ("now.Please"), not a link.
        if (!/^https?:\/\//i.test(match[0]) && written !== host) continue;
        const start = match.index ?? 0;
        const span = { start, end: start + match[0].length };
        if (host.split('.').some((label) => label.startsWith('xn--'))) found.punycode.push(span);
        else if (borrowsName(host)) found.lookalike.push(span);
        else if (SHORTENERS.has(registrable(host))) found.shortener.push(span);
        else found.link.push(span);
    }
    const kinds: { id: keyof typeof found; severity: Severity }[] = [
        { id: 'lookalike', severity: 'high' },
        { id: 'punycode', severity: 'high' },
        { id: 'shortener', severity: 'medium' },
        { id: 'link', severity: 'low' },
    ];
    return kinds.filter((kind) => found[kind.id].length > 0).map((kind) => ({ ...kind, spans: found[kind.id] }));
}

/** Twelve or more words in a row, all from the seed word list: a seed phrase, which must never be pasted anywhere. */
export function looksLikeSeed(text: string, words: ReadonlySet<string>): boolean {
    let run = 0;
    for (const token of text.toLowerCase().split(/[^a-z]+/)) {
        if (token === '') continue;
        run = words.has(token) ? run + 1 : 0;
        if (run >= SEED_RUN) return true;
    }
    return false;
}

const ORDER: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

/** Every rule the message trips, strongest first; a rule appears once, with all the places it matched. */
export function findFlags(raw: string): Flag[] {
    const text = raw.slice(0, MAX_MESSAGE);
    const flags: Flag[] = [];
    for (const rule of RULES) {
        const spans = spansOf(text, rule.pattern);
        if (spans.length > 0) flags.push({ id: rule.id, severity: rule.severity, spans });
    }
    flags.push(...linkFlags(text));
    const addresses = spansOf(text, ADDRESS);
    if (addresses.length > 0) flags.push({ id: 'address', severity: 'medium', spans: addresses });
    return flags.sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
}

/** The message as pieces, each either plain or marked with the strongest flag that covers it. */
export function markedPieces(raw: string, flags: readonly Flag[]): { text: string; severity: Severity | null }[] {
    const text = raw.slice(0, MAX_MESSAGE);
    const level: (Severity | null)[] = Array.from({ length: text.length }, () => null);
    for (const flag of flags) {
        for (const span of flag.spans) {
            for (let i = span.start; i < Math.min(span.end, text.length); i++) {
                const current = level[i];
                if (current === null || current === undefined || ORDER[flag.severity] < ORDER[current]) {
                    level[i] = flag.severity;
                }
            }
        }
    }
    const pieces: { text: string; severity: Severity | null }[] = [];
    for (let i = 0; i < text.length; i++) {
        const severity = level[i] ?? null;
        const last = pieces.at(-1);
        if (last && last.severity === severity) last.text += text[i];
        else pieces.push({ text: text[i] ?? '', severity });
    }
    return pieces;
}
