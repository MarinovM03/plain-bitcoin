import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { afterFirstPaint } from './dom.ts';

describe('afterFirstPaint', () => {
    let reportPaint = () => {};
    const page = { readyState: 'complete', hidden: false };

    beforeEach(() => {
        vi.useFakeTimers();
        page.hidden = false;
        vi.stubGlobal('window', {});
        vi.stubGlobal('document', page);
        vi.stubGlobal('performance', { getEntriesByName: () => [] });
        vi.stubGlobal(
            'PerformanceObserver',
            class {
                static supportedEntryTypes = ['paint'];
                constructor(report: (list: { getEntriesByName(): unknown[] }) => void) {
                    reportPaint = () => report({ getEntriesByName: () => [{}] });
                }
                observe() {}
                disconnect() {}
            },
        );
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('starts once the paint is reported, and only once', () => {
        const task = vi.fn();
        afterFirstPaint(task);
        vi.advanceTimersByTime(1000);
        expect(task).not.toHaveBeenCalled();
        reportPaint();
        vi.advanceTimersByTime(10_000);
        expect(task).toHaveBeenCalledTimes(1);
    });

    it('starts on its own when a page in view never hears of its paint', () => {
        const task = vi.fn();
        afterFirstPaint(task);
        vi.advanceTimersByTime(4000);
        expect(task).toHaveBeenCalledTimes(1);
    });

    it('waits for the paint while the page is in the background', () => {
        page.hidden = true;
        const task = vi.fn();
        afterFirstPaint(task);
        vi.advanceTimersByTime(60_000);
        expect(task).not.toHaveBeenCalled();
        reportPaint();
        vi.advanceTimersByTime(1000);
        expect(task).toHaveBeenCalledTimes(1);
    });
});
