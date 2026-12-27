import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const PORTAL_SDK: Record<'crazygames' | 'poki', string> = {
  crazygames: 'https://sdk.crazygames.com/crazygames-sdk-v3.js',
  poki: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js',
};

type PortalMode = 'none' | 'crazygames' | 'poki';

function resolvePortal(mode: string): PortalMode {
  return mode === 'crazygames' || mode === 'poki' ? mode : 'none';
}

/**
 * Adds the one portal SDK script to the HTML for a portal build.
 * Portal builds also drop the service worker file: the game runs inside the portal page.
 */
function portalPlugin(portal: PortalMode, outDir: string): Plugin {
  return {
    name: 'rot-raid-portal',
    transformIndexHtml(html) {
      if (portal === 'none') {
        return html;
      }
      return {
        html,
        tags: [
          {
            tag: 'script',
            attrs: { src: PORTAL_SDK[portal] },
            injectTo: 'head-prepend',
          },
        ],
      };
    },
    closeBundle() {
      if (portal === 'none') {
        return;
      }
      const swPath = join(outDir, 'sw.js');
      if (existsSync(swPath)) {
        rmSync(swPath);
      }
    },
  };
}

// Relative base keeps the build portable on GitHub Pages and both game portals.
export default defineConfig(({ mode }) => {
  const portal = resolvePortal(mode);
  const outDir = portal === 'none' ? 'dist' : `dist-${portal}`;
  return {
    base: './',
    define: {
      'import.meta.env.VITE_PLATFORM': JSON.stringify(portal),
    },
    plugins: [portalPlugin(portal, outDir)],
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true },
    build: {
      outDir,
      emptyOutDir: true,
      target: 'es2020',
      cssCodeSplit: false,
      assetsInlineLimit: 100_000,
    },
  };
});
