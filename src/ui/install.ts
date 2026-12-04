interface InstallPrompt extends Event {
    prompt(): Promise<void>;
}

const installed = () =>
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

const apple = () =>
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * The footer's install button: shown only where the browser offers to install, or on an iPhone or iPad, where it
 * opens the two Add to Home Screen steps instead. Never shown once the site runs as an installed app.
 */
export function watchInstall(): void {
    const box = document.getElementById('install');
    const button = document.getElementById('install-button');
    const steps = document.getElementById('install-steps');
    if (!box || !button || !steps || installed()) return;
    let offer: InstallPrompt | null = null;
    const hide = () => {
        box.hidden = true;
        offer = null;
    };
    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        offer = event as InstallPrompt;
        box.hidden = false;
    });
    window.addEventListener('appinstalled', hide);
    if (apple()) {
        button.setAttribute('aria-expanded', 'false');
        button.setAttribute('aria-controls', 'install-steps');
        box.hidden = false;
    }
    button.addEventListener('click', () => {
        if (offer) {
            const asked = offer;
            hide();
            asked.prompt().catch(() => {});
            return;
        }
        steps.hidden = !steps.hidden;
        button.setAttribute('aria-expanded', String(!steps.hidden));
    });
}
