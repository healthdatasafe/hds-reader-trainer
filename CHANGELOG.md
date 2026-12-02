# Changelog

## [Unreleased]

## [0.1.0] - 2026-12-02
- Added: scaffold (React 19, Vite, Tailwind v4, hds-style), English and French texts on hds-lib's locale.
- Added: settings panel: Reader endpoint (demo Reader, or `/reader` through the dev proxy), app key held in memory with
  an opt-in "remember" on backloop.dev and the trainer's own hostname only, language, live / replay mode.
- Added: document intake (PNG, JPEG, PDF), kept in memory with a preview; nothing is uploaded.
- Added: three-zone placeholder (picture | work | digital chart) for `hds-reader-ui/curation`'s `Workspace`.
- Added: dev server on `reader-trainer.backloop.dev` with a `/reader` proxy to `https://demo-reader-s.datasafe.dev`;
  `public/CNAME` for `demo-reader-trainer.datasafe.dev`; gh-pages deploy scripts and CI.
