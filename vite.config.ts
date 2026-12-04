/// <reference types="vitest/config" />
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import type { RouteId } from './src/app/routes.ts';
import { TOKENS } from './src/styles/tokens.ts';
import { pageAddresses, precacheFiles } from './src/sw/plan.ts';
import { TOOL_IDS } from './src/tools/index.ts';
import { OG_IMAGE, OG_PAGES, pageTitle, SHARE, SITE_DESCRIPTION, SITE_NAME, TOOLS } from './src/ui/copy.ts';
import { renderHome } from './src/ui/home.ts';
import { escapeHtml } from './src/ui/html.ts';
import { renderAnnouncer, renderFooter, renderHeader, renderNoscript } from './src/ui/shell.ts';
import { securityTxt } from './src/util/security-txt.ts';
import { POLICY_NAME } from './src/util/trusted.ts';

const DEFAULT_SITE_URL = 'https://plainbitcoin.org';

const API_ORIGINS = ['https://mempool.space', 'https://blockstream.info', 'https://api.coingecko.com'];

const CSP = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' data: blob:",
    `connect-src 'self' ${API_ORIGINS.join(' ')}`,
    "worker-src 'self'",
    "frame-src 'none'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "require-trusted-types-for 'script'",
    `trusted-types ${POLICY_NAME}`,
].join('; ');

const PERMISSIONS_POLICY = [
    'accelerometer=()',
    'autoplay=()',
    'browsing-topics=()',
    'camera=()',
    'clipboard-read=(self)',
    'clipboard-write=(self)',
    'display-capture=()',
    'encrypted-media=()',
    'fullscreen=()',
    'geolocation=()',
    'gyroscope=()',
    'hid=()',
    'idle-detection=()',
    'magnetometer=()',
    'microphone=()',
    'midi=()',
    'payment=()',
    'picture-in-picture=()',
    'publickey-credentials-get=()',
    'screen-wake-lock=()',
    'serial=()',
    'usb=()',
    'xr-spatial-tracking=()',
].join(', ');

// frame-ancestors is ignored in a meta tag, so the header carries it.
const HEADERS = `/*
  Content-Security-Policy: ${CSP}; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Permissions-Policy: ${PERMISSIONS_POLICY}
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  Cross-Origin-Resource-Policy: same-origin
  Strict-Transport-Security: max-age=31536000

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/sw.js
  Cache-Control: no-cache

/manifest.webmanifest
  Content-Type: application/manifest+json
  Cache-Control: no-cache

/.well-known/security.txt
  Content-Type: text/plain; charset=utf-8
  Cache-Control: no-cache
`;

function contentSecurityPolicy(): Plugin {
    return {
        name: 'plain-bitcoin:csp',
        apply: 'build',
        transformIndexHtml: () => [
            { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
        ],
    };
}

function cloudflareHeaders(siteUrl: string): Plugin {
    return {
        name: 'plain-bitcoin:headers',
        apply: 'build',
        generateBundle() {
            this.emitFile({ type: 'asset', fileName: '_headers', source: HEADERS });
            this.emitFile({
                type: 'asset',
                fileName: '.well-known/security.txt',
                source: securityTxt(siteUrl, new Date()),
            });
        },
    };
}

const ICONS = [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
];

function filesIn(folder: string): string[] {
    return readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => relative(folder, join(entry.parentPath, entry.name)));
}

/**
 * Install as an app: the manifest, the head links that point to it, and the service worker. The worker is built as
 * its own `sw.js`, and this build's id, pages and files are written into it, so each deploy replaces the last cache.
 */
function installable(): Plugin {
    let publicDir = '';
    return {
        name: 'plain-bitcoin:app',
        apply: 'build',
        enforce: 'post',
        configResolved(config) {
            publicDir = config.publicDir;
        },
        transformIndexHtml: () => [
            { tag: 'link', attrs: { rel: 'manifest', href: '/manifest.webmanifest' }, injectTo: 'head' },
            { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' }, injectTo: 'head' },
        ],
        generateBundle: {
            order: 'post',
            handler(_options, bundle) {
                this.emitFile({
                    type: 'asset',
                    fileName: 'manifest.webmanifest',
                    source: JSON.stringify({
                        id: '/',
                        name: SITE_NAME,
                        short_name: SITE_NAME,
                        description: SITE_DESCRIPTION,
                        start_url: '/',
                        scope: '/',
                        display: 'standalone',
                        background_color: TOKENS.void,
                        theme_color: TOKENS.void,
                        icons: ICONS,
                    }),
                });
                const worker = bundle['sw.js'];
                if (worker?.type !== 'chunk') throw new Error('sw.js was not built');
                const files = precacheFiles([...Object.keys(bundle), ...(publicDir ? filesIn(publicDir) : [])]);
                const pages = pageAddresses(TOOL_IDS);
                const index = bundle['index.html'];
                const version = createHash('sha256')
                    .update(JSON.stringify(files))
                    .update(index?.type === 'asset' ? String(index.source) : '')
                    .digest('hex')
                    .slice(0, 12);
                worker.code = worker.code
                    .replaceAll('__PB_VERSION__', JSON.stringify(version))
                    .replaceAll('__PB_PAGES__', JSON.stringify(pages))
                    .replaceAll('__PB_FILES__', JSON.stringify(files));
            },
        },
    };
}

function meta(attribute: 'name' | 'property', key: string, value: string): string {
    return `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`;
}

interface PageMeta {
    title: string;
    description: string;
    url: string;
    image: string;
    alt: string;
}

function pageMeta(siteUrl: string, route: RouteId): PageMeta {
    if (route === 'home') {
        return {
            title: SITE_NAME,
            description: SITE_DESCRIPTION,
            url: siteUrl,
            image: `${siteUrl}${OG_IMAGE.path}`,
            alt: OG_IMAGE.alt,
        };
    }
    return {
        title: pageTitle(TOOLS[route].name),
        description: OG_PAGES[route].line,
        url: `${siteUrl}${route}`,
        image: `${siteUrl}og/${route}.png`,
        alt: OG_PAGES[route].alt,
    };
}

function head(page: PageMeta): string {
    return [
        `<title>${escapeHtml(page.title)}</title>`,
        meta('name', 'description', page.description),
        `<link rel="canonical" href="${escapeHtml(page.url)}" />`,
        meta('name', 'theme-color', TOKENS.void),
        meta('property', 'og:type', 'website'),
        meta('property', 'og:site_name', SITE_NAME),
        meta('property', 'og:title', page.title),
        meta('property', 'og:description', page.description),
        meta('property', 'og:url', page.url),
        meta('property', 'og:image', page.image),
        meta('property', 'og:image:width', String(OG_IMAGE.width)),
        meta('property', 'og:image:height', String(OG_IMAGE.height)),
        meta('property', 'og:image:alt', page.alt),
        meta('name', 'twitter:card', 'summary_large_image'),
        meta('name', 'twitter:site', SHARE.handle),
        meta('name', 'twitter:title', page.title),
        meta('name', 'twitter:description', page.description),
        meta('name', 'twitter:image', page.image),
        meta('name', 'twitter:image:alt', page.alt),
    ].join('\n');
}

/**
 * Home is prerendered into index.html. Every other page gets its own copy with its own title and link preview and
 * an empty main, so X shows that page's card; the app draws the page itself.
 */
function shell(siteUrl: string): Plugin {
    const homeHead = head(pageMeta(siteUrl, 'home'));
    const homeMain = `<main id="main">${renderHome()}${renderNoscript()}</main>`;
    const body = [renderHeader(), homeMain, renderFooter(), renderAnnouncer()].join('\n');
    return {
        name: 'plain-bitcoin:shell',
        enforce: 'post',
        transformIndexHtml: {
            order: 'pre',
            handler: (html) => html.replace('<!--pb:head-->', homeHead).replace('<!--pb:body-->', body),
        },
        generateBundle(_options, bundle) {
            const index = bundle['index.html'];
            if (index?.type !== 'asset') return;
            const html = String(index.source);
            for (const route of TOOL_IDS) {
                this.emitFile({
                    type: 'asset',
                    fileName: `${route}/index.html`,
                    source: html
                        .replace(homeHead, head(pageMeta(siteUrl, route)))
                        .replace(homeMain, `<main id="main">${renderNoscript()}</main>`),
                });
            }
        },
    };
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    const siteUrl = (env.VITE_SITE_URL || DEFAULT_SITE_URL).replace(/\/?$/, '/');
    return {
        base: '/',
        define: { 'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl) },
        plugins: [contentSecurityPolicy(), cloudflareHeaders(siteUrl), shell(siteUrl), installable()],
        build: {
            target: 'es2022',
            // The 3D library is one lazy chunk of about 520 kB before gzip; scripts/check-budgets.mjs holds its limit.
            chunkSizeWarningLimit: 600,
            rolldownOptions: {
                input: { index: 'index.html', sw: 'src/sw/worker.ts' },
                output: {
                    entryFileNames: (chunk) => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js'),
                    chunkFileNames: (chunk) => {
                        const id = chunk.facadeModuleId ?? '';
                        const tool = /[\\/]tools[\\/](\w+)[\\/]index\.ts$/.exec(id)?.[1];
                        if (tool) return `assets/tool-${tool}-[hash].js`;
                        if (/[\\/]hero[\\/]stage\.ts$/.test(id)) return 'assets/hero-[hash].js';
                        const scene = /[\\/]hero[\\/]machines[\\/](\w+)\.ts$/.exec(id)?.[1];
                        if (scene) return `assets/hero-scene-${scene}-[hash].js`;
                        if (chunk.moduleIds.some((module) => /[\\/]hero[\\/]/.test(module))) {
                            return 'assets/hero-shared-[name]-[hash].js';
                        }
                        if (/[\\/]gauges[\\/]/.test(id)) return 'assets/picture-[name]-[hash].js';
                        if (/[\\/]postcard[\\/](tray|render)\.ts$/.test(id)) return 'assets/postcard-[name]-[hash].js';
                        return 'assets/[name]-[hash].js';
                    },
                },
            },
        },
        preview: { port: 4173, strictPort: true },
        test: { include: ['src/**/*.test.ts'] },
    };
});
