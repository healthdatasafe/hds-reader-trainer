import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react-swc';
import type { PluginOption } from 'vite';
import { defineConfig } from 'vitest/config';
import backloop from 'vite-plugin-backloop.dev';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// The demo Reader the dev server forwards `/reader` to: the browser then calls the trainer's own origin, until the
// session API answers CORS for the trainer origins (plan 148 H2).
const READER_PROXY_TARGET = 'https://demo-reader-s.datasafe.dev';

// The build redistributes third-party code (React and others MIT, pryv lib-js BSD-3 through hds-lib…), whose licences
// ask for their notice in the distribution: every package bundled, with its licence and notice files, goes to
// `THIRD-PARTY-NOTICES.txt` beside the app (plan 132 P3). Same plugin as hds-webapp's and doctor-dashboard's.
// HDS's own packages are left out (`hds-*`, and npm-linked ones resolve outside node_modules).
const NOTICE_FILE = /^(licen[cs]e|copying|notice)([.-].*)?$/i;
// packages that do not ship their licence file, with a copy kept in licenses/
const KEPT_LICENCES: Array<[RegExp, string]> = [[/^(pryv|@pryv\/.+)$/, 'licenses/pryv-lib-js.LICENSE']];

function thirdPartyNotices (appName: string): PluginOption {
  return {
    name: 'hds-third-party-notices',
    apply: 'build',
    generateBundle (_options, bundle) {
      const dirs = new Set<string>();
      for (const out of Object.values(bundle)) {
        if (out.type !== 'chunk') continue;
        for (const id of out.moduleIds) {
          const dir = id.replace(/\\/g, '/').match(/^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1];
          if (dir) dirs.add(dir);
        }
      }
      const packages = new Map<string, string>();
      for (const dir of dirs) {
        const pkgFile = path.join(dir, 'package.json');
        if (!fs.existsSync(pkgFile)) continue;
        const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
        if (typeof pkg.name !== 'string' || /^hds-/.test(pkg.name)) continue;
        const id = `${pkg.name}@${pkg.version}`;
        if (packages.has(id)) continue;
        const licence = typeof pkg.license === 'string' ? pkg.license : 'licence not declared';
        const texts = fs.readdirSync(dir).filter(f => NOTICE_FILE.test(f)).sort()
          .map(f => fs.readFileSync(path.join(dir, f), 'utf8').trim());
        const kept = KEPT_LICENCES.find(([name]) => name.test(pkg.name))?.[1];
        if (texts.length === 0 && kept) texts.push(fs.readFileSync(path.resolve(__dirname, kept), 'utf8').trim());
        packages.set(id, `${id} (${licence})\n\n${texts.length > 0 ? texts.join('\n\n') : `No licence file in the package; its package.json declares: ${licence}.`}`);
      }
      const body = [...packages.keys()].sort().map(id => packages.get(id)).join(`\n\n${'-'.repeat(80)}\n\n`);
      this.emitFile({
        type: 'asset',
        fileName: 'THIRD-PARTY-NOTICES.txt',
        source: `Third-party software in this build of ${appName} (${packages.size} packages)\n\n${'='.repeat(80)}\n\n${body}\n`
      });
    }
  };
}

// No browser-monitoring agent is injected here, deliberately (plan 88). Detection for this static app is external:
// synthetic and certificate checks.

// The backloop.dev certificate is for the https dev server only (B-2026-10-08-10): `vite build` runs as 'build', and
// vitest runs as 'serve' but sets VITEST, so neither fetches a certificate.
const useBackloop = (command: string, mode: string): boolean =>
  command === 'serve' && !process.env.VITEST && mode !== 'raw';

export default defineConfig(({ command, mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    thirdPartyNotices('the HDS Reader trainer'),
    ...(useBackloop(command, mode) ? [backloop('reader-trainer', Number(process.env.DEV_PORT) || 5585) as unknown as PluginOption] : [])
  ],
  base: '/',
  build: { outDir: 'dist' },
  resolve: {
    dedupe: ['react', 'react-dom', 'hds-lib'],
    alias: { '@': path.resolve(__dirname, 'src') }
  },
  optimizeDeps: {
    // hds-lib has CJS dependencies (pryv): pre-bundled once
    // hds-reader-ui pre-bundled too: served raw, Vite dev loads its .tsx modules twice (with and without `?v=`), and
    // the workspace's picture context splits in two (the picture then never shows the boxes). The build is unaffected.
    // react-dom: imported (createPortal) only by the libs, so never found by the scan.
    include: ['hds-lib', 'hds-reader-ui/curation', 'hds-reader-ui/session', 'hds-reader-ui/creighton', 'react-dom'],
    // served as their TS source: they share the app's one hds-lib (one model singleton), and hds-forms-js's `?worker`
    // import (pdf.js) is left to Vite, which esbuild's pre-bundling cannot read
    exclude: ['hds-forms-js', 'hds-feminine-cycle-ui']
  },
  server: {
    fs: { allow: ['..'] },
    proxy: {
      '/reader': {
        target: READER_PROXY_TARGET,
        changeOrigin: true,
        secure: true,
        rewrite: (p: string) => p.replace(/^\/reader/, '')
      }
    }
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './vitest-setup.ts',
    // the HDS UI libs export their TypeScript source: transformed by vitest, not loaded as is by Node
    server: { deps: { inline: ['hds-reader-ui', 'hds-forms-js', 'hds-feminine-cycle-ui'] } }
  }
}));
