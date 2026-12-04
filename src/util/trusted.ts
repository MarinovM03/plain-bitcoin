import type { SafeHtml } from '../ui/html.ts';

/** The CSP's `trusted-types` names this one policy; any other HTML or script URL sink throws. */
export const POLICY_NAME = 'plain-bitcoin';

interface Policy {
    createHTML(value: string): unknown;
    createScriptURL(value: string): unknown;
}

type Factory = { createPolicy(name: string, rules: { [K in keyof Policy]: (value: string) => string }): Policy };

let policy: Policy | null | undefined;

/** Only same-origin scripts may run as workers; anything else is refused before it reaches the browser. */
export function sameOriginScript(value: string, base: string): string {
    const url = new URL(value, base);
    if (url.origin !== new URL(base).origin) throw new TypeError(`Refused script URL ${url.origin}`);
    return url.href;
}

function trusted(): Policy | null {
    if (policy !== undefined) return policy;
    const factory = (window as unknown as { trustedTypes?: Factory }).trustedTypes;
    policy = factory
        ? factory.createPolicy(POLICY_NAME, {
              // Only `setHtml` reaches this, and it takes markup the `html` template has already escaped.
              createHTML: (value) => value,
              createScriptURL: (value) => sameOriginScript(value, window.location.href),
          })
        : null;
    return policy;
}

export function setHtml(element: Element, markup: SafeHtml): void {
    const rules = trusted();
    element.innerHTML = (rules ? rules.createHTML(markup.value) : markup.value) as string;
}

export function scriptUrl(url: URL | string): string {
    const rules = trusted();
    const href = sameOriginScript(String(url), window.location.href);
    return (rules ? rules.createScriptURL(href) : href) as string;
}
