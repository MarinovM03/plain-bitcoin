import type { SceneData } from '../gauges/types.ts';
import { attach, type MachineId, type MachineInputs, type View, type ViewOptions } from '../hero/bus.ts';

/**
 * A machine's scene with a flat drawing of the same numbers behind it. The drawing shows only where the scene cannot:
 * no graphics support, Save-Data, a lost context or a scene that failed to load.
 */
export function attachDrawn<K extends MachineId>(
    stage: HTMLElement,
    id: K,
    input: MachineInputs[K],
    options: ViewOptions,
    draw: (input: MachineInputs[K]) => SceneData,
): View<K> {
    const page = document.documentElement;
    const view = attach(stage, id, input, options);
    const box = document.createElement('div');
    box.className = 'drawn';
    stage.prepend(box);
    let latest = input;
    let raf = 0;
    let gone = false;

    async function paint(): Promise<void> {
        raf = 0;
        if (gone || page.dataset.scene !== 'still') return;
        const [{ paintGauge }, { loadLayout }] = await Promise.all([
            import('../gauges/paint.ts'),
            import('../gauges/index.ts'),
        ]);
        const layout = await loadLayout(draw(latest).id);
        const { clientWidth: width, clientHeight: height } = box;
        if (gone || width <= 0 || height <= 0) return;
        paintGauge(box, layout(draw(latest), { width, height, mini: false }), true);
    }

    // Once a frame at most, however often the numbers change.
    const queue = () => {
        raf ||= requestAnimationFrame(() => {
            paint().catch(() => {});
        });
    };
    const sizes = new ResizeObserver(queue);
    sizes.observe(box);
    const scene = new MutationObserver(queue);
    scene.observe(page, { attributeFilter: ['data-scene'] });
    queue();

    return {
        set(next) {
            latest = next;
            view.set(next);
            queue();
        },
        detach() {
            gone = true;
            cancelAnimationFrame(raf);
            sizes.disconnect();
            scene.disconnect();
            view.detach();
        },
    };
}
