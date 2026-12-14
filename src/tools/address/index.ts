import { type ChainStats, explorerUrl, fetchChainStats } from '../../data/address.ts';
import { mountPicture } from '../../gauges/mount.ts';
import { attach } from '../../hero/bus.ts';
import {
    type Address,
    type AddressPart,
    type Analysis,
    analyseAddress,
    type InvalidAddress,
    type PartRole,
} from '../../model/address.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { type AddressText, addressText } from '../../postcard/words.ts';
import { ADDRESS_SAMPLES } from '../../ui/address-view.ts';
import { ADDRESS, PICTURE } from '../../ui/copy.ts';
import { ADDRESS_TEXT } from '../../ui/copy-address.ts';
import { CAPTION } from '../../ui/copy-table.ts';
import { EMPTY_FIGURE } from '../../ui/output.ts';
import { mountParts } from '../../ui/scene-parts.ts';
import { find } from '../../util/dom.ts';
import { formatBtcExact, formatSats, formatUtcStamp } from '../../util/format.ts';
import { mountCompare } from './compare.ts';
import { charRoles, EMPTY_TRAY, trayInput } from './tray-input.ts';

const SETTLE_MS = 700;
const MULTISIG_TYPES = new Set(['p2sh', 'p2wsh', 'p2tr']);

type TrayPart = keyof typeof ADDRESS_TEXT.tray.parts;

const TRAY_PART: Record<PartRole, TrayPart> = {
    hrp: 'start',
    separator: 'start',
    version: 'start',
    prefix: 'start',
    program: 'body',
    body: 'body',
    checksum: 'checksum',
};

interface Legend {
    swatch: PartRole;
    text: string;
    label: string;
    bad?: boolean;
}

function span(text: string, className: string): HTMLSpanElement {
    const element = document.createElement('span');
    element.className = className;
    element.textContent = text;
    return element;
}

function shorten(text: string): string {
    return text.length > 14 ? `${text.slice(0, 6)}…${text.slice(-6)}` : text;
}

function partLabel(part: AddressPart, analysis: Address | InvalidAddress): string {
    const valid = analysis.kind === 'address' ? analysis : null;
    switch (part.role) {
        case 'hrp':
            return valid ? ADDRESS_TEXT.parts.hrp(ADDRESS_TEXT.networks[valid.network]) : ADDRESS_TEXT.parts.hrpUnknown;
        case 'separator':
            return ADDRESS_TEXT.parts.separator;
        case 'version':
            return valid?.witnessVersion != null
                ? ADDRESS_TEXT.parts.version(valid.witnessVersion)
                : ADDRESS_TEXT.parts.versionUnknown;
        case 'program':
            return valid && valid.type !== 'p2pkh' && valid.type !== 'p2sh'
                ? ADDRESS_TEXT.parts.program(valid.programBytes, ADDRESS_TEXT.programs[valid.type])
                : ADDRESS_TEXT.parts.programUnknown;
        case 'checksum':
            return valid
                ? ADDRESS_TEXT.parts.checksum(ADDRESS_TEXT.encodings[valid.encoding])
                : ADDRESS_TEXT.parts.checksumBad;
        case 'prefix':
            return valid
                ? ADDRESS_TEXT.parts.prefix(ADDRESS_TEXT.types[valid.type], ADDRESS_TEXT.networks[valid.network])
                : ADDRESS_TEXT.parts.prefixUnknown;
        case 'body':
            return ADDRESS_TEXT.parts.body;
    }
}

function invalidCaption(analysis: InvalidAddress): string {
    if (analysis.suspect !== null || analysis.reason === 'characters') return CAPTION.addressBad;
    return analysis.reason === 'checksum' ? CAPTION.addressLoose : CAPTION.address;
}

function whyInvalid(analysis: InvalidAddress): string {
    const position = (analysis.suspect ?? 0) + 1;
    switch (analysis.reason) {
        case 'checksum':
            if (analysis.encoding === 'base58check') return ADDRESS_TEXT.why.checksumBase58;
            return analysis.suspect === null ? ADDRESS_TEXT.why.checksumBech32 : ADDRESS_TEXT.why.checksumAt(position);
        case 'characters':
            return ADDRESS_TEXT.why.characters(position, analysis.encoding);
        default:
            return ADDRESS_TEXT.why[analysis.reason];
    }
}

export function mountAddress(root: HTMLElement, siteUrl: string): () => void {
    const form = find<HTMLFormElement>(root, '.tool__inputs');
    const input = find<HTMLInputElement>(root, '#address-input');
    const pasteButton = find<HTMLButtonElement>(root, '#address-paste');
    const guard = find(root, '#address-guard');
    const figure = find(root, '#tool-result');
    const big = find(root, '#tool-result-figure');
    const detail = find(root, '#tool-result-detail');
    const status = find(root, '#tool-result-status');
    const source = find(root, '#tool-source');
    const partsSection = find(root, '#address-parts');
    const partsText = find(root, '#address-text');
    const bytesText = find(root, '#address-bytes');
    const legend = find(root, '#address-legend');
    const about = find(root, '#address-about');
    const multisig = find(root, '#address-multisig');
    const lookupButton = find<HTMLButtonElement>(root, '#address-lookup');
    const lookupLabel = find(lookupButton, '.button__label');
    const lookupStatus = find(root, '#address-lookup-status');
    const chain = find(root, '#address-chain');
    const explorer = find<HTMLAnchorElement>(root, '#address-explorer');

    const picture = mountPicture(root);
    const compare = mountCompare(root, input);
    const stage = find(root, '[data-machine="tray"]');
    let checked: Address | InvalidAddress | null = null;
    let tray = EMPTY_TRAY;
    const trayParts = mountParts(stage, {
        parts: ADDRESS_TEXT.tray.parts,
        sceneLabel: ADDRESS_TEXT.tray.sceneLabel,
        close: ADDRESS_TEXT.tray.close,
        now: (part) => {
            if (!checked) return '';
            const found = checked;
            const lines = found.parts
                .filter((piece) => TRAY_PART[piece.role] === part)
                .map((piece) => partLabel(piece, found));
            const suspect = found.kind === 'invalid' ? found.suspect : null;
            const role = suspect === null ? undefined : found.parts.find((p) => suspect >= p.start && suspect < p.end);
            if (suspect !== null && role && TRAY_PART[role.role] === part)
                lines.push(ADDRESS_TEXT.parts.suspect(suspect + 1));
            return lines.length > 0 ? `${lines.join('. ')}.` : '';
        },
        changed: () => showTray(),
    });
    const trayView = attach(stage, 'tray', EMPTY_TRAY, { page: true });
    function showTray(): void {
        const roles = new Set(checked?.parts.map((piece) => TRAY_PART[piece.role]) ?? []);
        for (const part of ['start', 'body', 'checksum'] as const) trayParts.offer(part, roles.has(part));
        trayParts.refresh();
        trayView.set({ ...tray, focus: trayParts.focus, room: trayParts.room() });
    }
    const site = siteAddress(siteUrl);
    const samples = new Set<string>(Object.values(ADDRESS_SAMPLES));
    let address: Address | null = null;
    let text: AddressText | null = null;
    let sequence = 0;
    let lookup: AbortController | null = null;
    let settleTimer = 0;
    const share = bindShareBar(root, {
        postcard: () => text?.postcard ?? null,
        site,
        onStatus: (message) => {
            window.clearTimeout(settleTimer);
            status.textContent = message;
        },
    });

    function settle(message: string): void {
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(() => {
            status.textContent = message;
        }, SETTLE_MS);
    }

    function showGuard(message: string | null): void {
        guard.hidden = message === null;
        guard.textContent = message ?? '';
    }

    function showResult(headline: string | null, line: string): void {
        if (headline === null) {
            figure.replaceChildren(span(line, 'result__empty'));
            detail.textContent = '';
        } else {
            figure.textContent = headline;
            detail.textContent = line;
        }
        settle(headline === null ? line : `${headline} ${line}`);
    }

    function resetLookup(): void {
        lookup?.abort();
        lookup = null;
        chain.hidden = true;
        chain.replaceChildren();
        lookupStatus.hidden = true;
        lookupStatus.textContent = '';
        lookupLabel.textContent = ADDRESS.lookUp;
    }

    function renderParts(analysis: Address | InvalidAddress | null): void {
        if (!analysis || analysis.parts.length === 0) {
            partsSection.hidden = true;
            partsText.replaceChildren();
            bytesText.replaceChildren();
            legend.replaceChildren();
            return;
        }
        const suspect = analysis.kind === 'invalid' ? analysis.suspect : null;
        const checksumBad = analysis.kind === 'invalid' && analysis.reason === 'checksum';
        const rows: Legend[] = [];
        const nodes: Node[] = [];
        for (const part of analysis.parts) {
            const piece = analysis.text.slice(part.start, part.end);
            const bad = checksumBad && part.role === (analysis.encoding === 'base58check' ? 'body' : 'checksum');
            const className = `part part--${part.role}${bad ? ' part--bad' : ''}`;
            if (suspect !== null && suspect >= part.start && suspect < part.end) {
                const at = suspect - part.start;
                nodes.push(
                    span(piece.slice(0, at), className),
                    span(piece.charAt(at), `${className} part--suspect`),
                    span(piece.slice(at + 1), className),
                );
            } else {
                nodes.push(span(piece, className));
            }
            rows.push({ swatch: part.role, text: shorten(piece), label: partLabel(part, analysis), bad });
        }
        if (suspect !== null) {
            rows.push({
                swatch: 'checksum',
                text: analysis.text.charAt(suspect),
                label: ADDRESS_TEXT.parts.suspect(suspect + 1),
                bad: true,
            });
        }
        partsText.replaceChildren(...nodes);

        const bytes = analysis.bytes;
        bytesText.hidden = bytes === null;
        if (bytes) {
            const hashOf = analysis.kind === 'address' && (analysis.type === 'p2pkh' || analysis.type === 'p2sh');
            bytesText.replaceChildren(
                span(bytes.version, 'part part--version'),
                span(bytes.hash, 'part part--program'),
                span(bytes.checksum, `part part--checksum${checksumBad ? ' part--bad' : ''}`),
            );
            rows.push(
                { swatch: 'version', text: bytes.version, label: ADDRESS_TEXT.parts.bytesVersion },
                {
                    swatch: 'program',
                    text: shorten(bytes.hash),
                    label: hashOf
                        ? ADDRESS_TEXT.parts.bytesHash(ADDRESS_TEXT.hashes[analysis.type as 'p2pkh' | 'p2sh'])
                        : ADDRESS_TEXT.parts.bytesHashUnknown,
                },
                {
                    swatch: 'checksum',
                    text: bytes.checksum,
                    label: checksumBad ? ADDRESS_TEXT.parts.bytesChecksumBad : ADDRESS_TEXT.parts.bytesChecksum,
                    bad: checksumBad,
                },
            );
        } else {
            bytesText.replaceChildren();
        }

        legend.replaceChildren(
            ...rows.map((row) => {
                const item = document.createElement('div');
                item.className = 'address-parts__row';
                const term = document.createElement('dt');
                term.append(span(row.text, `part part--${row.swatch}${row.bad ? ' part--bad' : ''}`));
                const description = document.createElement('dd');
                description.textContent = row.label;
                item.append(term, description);
                return item;
            }),
        );
        partsSection.hidden = false;
    }

    function setAddress(next: Address | null): void {
        address = next;
        resetLookup();
        const mainnet = next?.network === 'mainnet' && next.type !== 'future';
        lookupButton.disabled = !mainnet;
        explorer.hidden = !mainnet;
        if (next && mainnet) explorer.href = explorerUrl(next.text);
        if (next && !mainnet && next.network !== 'mainnet') {
            lookupStatus.hidden = false;
            lookupStatus.textContent = ADDRESS_TEXT.lookupMainnet;
        }
        about.hidden = next === null;
        about.textContent = next ? ADDRESS_TEXT.about[next.type] : '';
        multisig.hidden = !next || !MULTISIG_TYPES.has(next.type);
        source.textContent = next ? ADDRESS_TEXT.source(ADDRESS_TEXT.specs[next.encoding]) : ADDRESS.sourceIdle;
    }

    function updateCard(): void {
        text = address ? addressText(address, samples.has(address.text)) : null;
        share.setEnabled(text !== null);
    }

    function renderScene(analysis: Analysis): void {
        const empty = {
            id: 'address',
            text: '',
            roles: [],
            state: 'empty',
            suspect: null,
            checksumBad: false,
        } as const;
        checked = analysis.kind === 'address' || analysis.kind === 'invalid' ? analysis : null;
        tray = trayInput(analysis);
        showTray();
        if (analysis.kind === 'address') {
            const kind = ADDRESS_TEXT.figures[analysis.type];
            big.textContent = kind;
            picture.set(
                { ...empty, text: analysis.text, roles: charRoles(analysis), state: 'valid', kind },
                CAPTION.address,
            );
            return;
        }
        if (analysis.kind === 'invalid') {
            const kind = analysis.reason === 'checksum' ? ADDRESS_TEXT.figures.checksum : ADDRESS_TEXT.figures.invalid;
            big.textContent = kind;
            picture.set(
                {
                    ...empty,
                    kind,
                    text: analysis.text,
                    roles: charRoles(analysis),
                    state: 'invalid',
                    suspect: analysis.suspect,
                    checksumBad: analysis.reason === 'checksum',
                },
                invalidCaption(analysis),
            );
            return;
        }
        if (analysis.kind === 'lightning') big.textContent = ADDRESS_TEXT.figures.lightning;
        else if (analysis.kind === 'extended-public') big.textContent = ADDRESS_TEXT.figures.extendedPublic;
        else big.textContent = EMPTY_FIGURE;
        picture.set(empty, PICTURE.addressEmpty);
    }

    function render(analysis: Analysis): void {
        showGuard(null);
        renderScene(analysis);
        if (analysis.kind === 'secret') {
            input.value = '';
            showGuard(ADDRESS_TEXT.secret);
        }
        if (analysis.kind === 'extended-public') showGuard(ADDRESS_TEXT.extendedPublic);
        setAddress(analysis.kind === 'address' ? analysis : null);
        renderParts(analysis.kind === 'address' || analysis.kind === 'invalid' ? analysis : null);
        updateCard();
        switch (analysis.kind) {
            case 'empty':
            case 'secret':
                showResult(null, ADDRESS.empty);
                break;
            case 'extended-public':
                showResult(ADDRESS_TEXT.extendedPublicHeadline, ADDRESS_TEXT.extendedPublic);
                break;
            case 'lightning':
                showResult(ADDRESS_TEXT.lightningHeadline, ADDRESS_TEXT.lightningDetail);
                break;
            case 'address':
                if (text) showResult(text.headline, text.detail);
                break;
            case 'invalid':
                showResult(ADDRESS_TEXT.invalid[analysis.reason], whyInvalid(analysis));
                break;
        }
        compare.update();
    }

    async function analyse(): Promise<void> {
        const current = ++sequence;
        const analysis = await analyseAddress(input.value);
        if (current === sequence) render(analysis);
    }

    function row(label: string, value: string): HTMLDivElement {
        const item = document.createElement('div');
        item.className = 'stat';
        const term = document.createElement('dt');
        term.textContent = label;
        const description = document.createElement('dd');
        description.textContent = value;
        item.append(term, description);
        return item;
    }

    function amount(sats: number): string {
        return `${formatBtcExact(sats)} (${formatSats(sats)})`;
    }

    function showStats(stats: ChainStats, checkedAt: number): void {
        const rows = [
            row(ADDRESS_TEXT.rows.balance, amount(stats.balance)),
            row(ADDRESS_TEXT.rows.received, amount(stats.received)),
            row(ADDRESS_TEXT.rows.sent, amount(stats.sent)),
            row(ADDRESS_TEXT.rows.txs, ADDRESS_TEXT.txs(stats.txCount)),
        ];
        if (stats.pendingTxCount > 0) {
            const sign = stats.pendingChange < 0 ? '-' : '+';
            const change = `${sign}${formatBtcExact(Math.abs(stats.pendingChange))}`;
            rows.push(row(ADDRESS_TEXT.rows.pending, ADDRESS_TEXT.pending(stats.pendingTxCount, change)));
        }
        chain.replaceChildren(...rows);
        chain.hidden = false;
        lookupStatus.hidden = false;
        lookupStatus.textContent = ADDRESS_TEXT.lookupChecked(formatUtcStamp(checkedAt));
    }

    async function lookUp(): Promise<void> {
        if (!address || lookupButton.disabled) return;
        resetLookup();
        const controller = new AbortController();
        lookup = controller;
        lookupButton.disabled = true;
        lookupLabel.textContent = ADDRESS_TEXT.lookingUp;
        try {
            const stats = await fetchChainStats(window.fetch.bind(window), address.text, controller.signal);
            if (lookup === controller) showStats(stats, Date.now());
        } catch {
            if (lookup === controller) {
                lookupStatus.hidden = false;
                lookupStatus.textContent = ADDRESS_TEXT.lookupFailed;
            }
        } finally {
            if (lookup === controller) {
                lookupButton.disabled = false;
                lookupLabel.textContent = ADDRESS.lookUp;
            }
        }
    }

    async function paste(): Promise<void> {
        try {
            input.value = await navigator.clipboard.readText();
        } catch {
            showGuard(ADDRESS_TEXT.pasteBlocked);
            return;
        }
        await analyse();
    }

    const onSubmit = (event: SubmitEvent) => event.preventDefault();
    form.addEventListener('submit', onSubmit);
    input.addEventListener('input', () => {
        analyse().catch(() => {});
    });
    lookupButton.addEventListener('click', () => {
        lookUp().catch(() => {});
    });
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-sample]')) {
        button.addEventListener('click', () => {
            input.value = button.dataset.sample ?? '';
            analyse().catch(() => {});
        });
    }
    if (typeof navigator.clipboard?.readText === 'function') {
        pasteButton.hidden = false;
        pasteButton.addEventListener('click', () => {
            paste().catch(() => {});
        });
    }
    analyse().catch(() => {});

    return () => {
        sequence += 1;
        lookup?.abort();
        window.clearTimeout(settleTimer);
        form.removeEventListener('submit', onSubmit);
        share.dispose();
        picture.dispose();
        trayView.detach();
        trayParts.dispose();
    };
}
