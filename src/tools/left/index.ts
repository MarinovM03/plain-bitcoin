import { nextHalving } from '../../data/halvings.ts';
import { HEIGHT_ANCHOR, heightFeed, type Tip } from '../../data/height.ts';
import { MAX_SUPPLY, supplyAt, TARGET_BLOCK_SECONDS } from '../../model/supply.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { leftPostcard } from '../../postcard/words.ts';
import { LEFT_PAGE } from '../../ui/copy.ts';
import { LEFT_TEXT } from '../../ui/copy-left.ts';
import { attachDrawn } from '../../ui/drawn.ts';
import { ZOOM_STEPS } from '../../ui/left-view.ts';
import { mountParts } from '../../ui/scene-parts.ts';
import { afterFirstPaint, find, link } from '../../util/dom.ts';
import { formatBtc, formatBtcExact, formatDay, formatPpm, formatUtcStamp, formatWhole } from '../../util/format.ts';
import { CUBE_SATS, cubeFilledAt, watchActive } from './counter.ts';
import { lastBlockLine } from './last-block.ts';

const MEMPOOL = 'https://mempool.space/';
export function mountLeft(root: HTMLElement, siteUrl: string): () => void {
    const panel = find(root, '#numbers-panel');
    const source = find(root, '#tool-source');
    const status = find(root, '#left-status');
    const cell = (id: string) => find(panel, `#left-${id}`);
    const kicker = find(root, '#left-kicker');
    const zoom = find<HTMLInputElement>(root, '#left-zoom');
    const zoomLine = find(root, '#left-zoom-line');
    const site = siteAddress(siteUrl);
    const heights = heightFeed();
    const owner = {};
    let tip = heights.tip;
    let held: number | null = null;
    const stage = find(root, '[data-machine="wall"]');
    const parts = mountParts(stage, {
        parts: LEFT_TEXT.parts,
        sceneLabel: LEFT_TEXT.sceneLabel,
        close: LEFT_TEXT.close,
        now: (part) => {
            const supply = supplyAt(tip.height);
            if (part === 'mined') return LEFT_TEXT.minedNow(formatBtc(supply.issued), formatPpm(supply.issuedPpm));
            if (part === 'left') return LEFT_TEXT.leftNow(formatBtc(supply.left));
            const percent = `${(((supply.issued % CUBE_SATS) / CUBE_SATS) * 100).toFixed(1)}%`;
            const filled = cubeFilledAt(tip.height);
            if (filled === null) return LEFT_TEXT.cubeLast(percent);
            const blocks = filled - tip.height;
            return LEFT_TEXT.cubeNow(
                percent,
                formatBtcExact(supply.subsidy),
                formatWhole(blocks),
                formatWhole(Math.max(1, Math.round((blocks * TARGET_BLOCK_SECONDS) / 86_400))),
            );
        },
        changed: () => showWall(),
    });
    const wall = attachDrawn(
        stage,
        'wall',
        { issued: supplyAt(tip.height).issued / MAX_SUPPLY, zoom: null, focus: null, room: 0 },
        { page: true },
        ({ issued }) => ({ id: 'left', issued }),
    );
    function showWall(): void {
        parts.refresh();
        wall.set({
            issued: supplyAt(tip.height).issued / MAX_SUPPLY,
            zoom: held,
            focus: parts.focus,
            room: parts.room(),
        });
    }
    zoom.addEventListener('input', () => {
        held = Number(zoom.value) / ZOOM_STEPS;
        zoom.style.setProperty('--at', String(held));
        zoomLine.textContent = held === 0 ? LEFT_PAGE.zoomAll : LEFT_TEXT.zoomNow;
        showWall();
    });
    let ticker = 0;
    const share = bindShareBar(root, {
        postcard: () =>
            leftPostcard({
                supply: supplyAt(tip.height),
                api: tip.source === 'live' ? tip.api : null,
                checkedAt: tip.checkedAt,
            }),
        site,
        onStatus: (message) => {
            status.textContent = message;
        },
    });

    const lastBlock = () => lastBlockLine(tip);

    function renderSource(): void {
        const parts: (string | Node)[] = [LEFT_TEXT.heightLabel];
        if (tip.source === 'live' && tip.api) {
            parts.push(link(tip.api, `https://${tip.api}/`), LEFT_TEXT.heightLive(formatUtcStamp(tip.checkedAt)));
        } else if (tip.source === 'offline') {
            parts.push(
                LEFT_TEXT.heightOffline(formatWhole(HEIGHT_ANCHOR.height), formatUtcStamp(HEIGHT_ANCHOR.time * 1000)),
            );
        } else {
            parts.push(link(LEFT_TEXT.heightFallback, MEMPOOL), '. ');
        }
        parts.push(LEFT_TEXT.supplyLabel, LEFT_TEXT.supplySource);
        source.replaceChildren(...parts);
    }

    function render(): void {
        const supply = supplyAt(tip.height);
        cell('left').textContent = formatBtc(supply.left);
        cell('issued').textContent = formatBtc(supply.issued);
        cell('share').textContent = formatPpm(supply.issuedPpm);
        cell('reward').textContent = formatBtcExact(supply.subsidy);
        cell('height').textContent = formatWhole(supply.height);
        cell('last').textContent = lastBlock();
        cell('halving').textContent = LEFT_TEXT.halvingAt(
            formatWhole(supply.nextHalving),
            formatWhole(supply.blocksToHalving),
        );
        cell('next-reward').textContent = formatBtcExact(supply.nextSubsidy);
        const halving = nextHalving(tip, Date.now());
        const day = formatDay(halving.estimatedAt);
        cell('halving-date').textContent = halving.measured
            ? LEFT_TEXT.halvingDayPaced(day)
            : LEFT_TEXT.halvingDay(day);
        cell('max').textContent = formatBtcExact(MAX_SUPPLY);
        panel.dataset.source = tip.source;
        renderSource();

        const height = formatWhole(supply.height);
        kicker.textContent = tip.source === 'live' ? LEFT_TEXT.kicker(height) : LEFT_TEXT.kickerEstimate(height);
        showWall();
        share.setEnabled(true);
    }

    function setTicking(on: boolean): void {
        window.clearInterval(ticker);
        ticker = on
            ? window.setInterval(() => {
                  cell('last').textContent = lastBlock();
              }, 1000)
            : 0;
    }

    render();
    const unsubscribe = heights.subscribe((next: Tip) => {
        tip = next;
        render();
    });
    let disposed = false;
    let unwatch = () => {};
    afterFirstPaint(() => {
        if (disposed) return;
        unwatch = watchActive(panel, (active) => {
            heights.setActive(owner, active);
            setTicking(active);
        });
    });

    return () => {
        wall.detach();
        parts.dispose();
        disposed = true;
        unwatch();
        unsubscribe();
        setTicking(false);
        share.dispose();
    };
}
