# HDS Reader trainer

A standalone web app to **train and test the HDS Reader**: load a document, run a read, control the draft cell by cell,
answer the Reader's questions, keep corrections, score a read against a known truth, and replay saved reads. The first
component is the control of **Creighton charts**.

Live: <https://demo-reader-trainer.datasafe.dev> (gh-pages).

## Status (0.1.0)

Scaffold only: settings, document intake and the three-zone control layout (picture | work | digital chart) as a
placeholder. The Reader transport (live session API and replay), the control screen and scoring come from the
[`hds-reader-ui`](https://github.com/healthdatasafe/hds-reader-ui-js) library in the next versions. No Reader call is
made yet.

## Data rule

**Synthetic charts or the anonymised D38 tables only.** The trainer reads documents picked from the local disk; their
bytes stay in the browser's memory and nothing is uploaded until the Reader transport lands, and then only to the
demo Reader. Never load another real document, and never commit a real document or a recorded read of one
(`local/` is gitignored for that purpose).

## Settings

- **Reader endpoint**: `https://demo-reader-s.datasafe.dev` by default, or `/reader`, which the dev server forwards to
  the demo Reader (same origin, until the session API answers CORS for the trainer's origins).
- **App key**: pasted at runtime, never bundled, never logged, never put in a URL. Held in the tab's memory by default.
  "Remember on this device" writes it to `localStorage`, offered only on a `*.backloop.dev` dev server and on
  `demo-reader-trainer.datasafe.dev` (an origin no other app shares; a `*.github.io` origin is shared by every project
  page).
- **Language**: English or French (texts through hds-lib's `localizeText`, like hds-forms-js).
- **Mode**: `live` (reads on the Reader) or `replay` (saved reads, nothing sent).

## Prerequisites

- Node.js >= 24
- npm

## Setup

```sh
npm run setup
```

Installs the modules and the pre-commit hook, and clones the `gh-pages` branch into `dist/` once it exists
(`scripts/init-gh-pages.sh` creates it the first time).

## Development

```sh
npm run dev
```

Serves `https://reader-trainer.backloop.dev:5585` (`DEV_PORT` to change the port) and proxies `/reader` to the demo
Reader. `npm run dev:raw` serves plain HTTP without backloop.dev.

## Deploy

```sh
npm run deploy
```

Builds and pushes to `gh-pages` from a clean, pushed `main`; `public/CNAME` ships the custom domain, and the script waits
until the site serves the new `version.json`. A static SPA with no client-side monitoring agent: detection is a
synthetic and a certificate monitor registered in `infra/dev-deploy/config/apps.yml`.

## License

[BSD-3-Clause](LICENSE)
