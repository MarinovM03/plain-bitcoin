const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion(): boolean {
    return window.matchMedia(REDUCED_MOTION).matches;
}
