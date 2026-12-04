# Changelog

## [Unreleased]

## [0.8.0] - 2026-12-04
- Changed (plan 128 D109: only generated test charts and real charts are reading evidence): the default truth is hds-reader-bench's test-chart set v1 (`vectors-truth.json`, 20 charts `chart-v1-01.jpg` to `-20.jpg`, bundled); a truth file in that form can be picked, the practice charts' list form still too. The two hand-written replay presets are labelled "UI replay, made up (not a read)"; the live 0003 preset stays.

## [0.7.1] - 2026-12-04
- Fixed: a row's first box reads "Row 1 day:", not "Row 1, day of box 1:" (hds-reader-ui 0.14.1).

## [0.7.0] - 2026-12-03
- Added: "Label pictures" (`#label`, plan 149 decision 7): one local picture at a time, one answer ("whole, flat, legible chart of this form": yes, or no with the reason), by labeller A or B. Pictures are only shown, never sent or saved, and their names neither shown nor kept; the export holds counts and, per picture, its SHA-256, its size, the answer and the reason code. An export can be loaded again to carry on.
- Changed: on hds-lib 2.115.1 and hds-forms-js 0.85.0.

## [0.6.0] - 2026-12-03
- Added: a live read follows the Reader's quota state (plan 128 phase Q): when the Reader would not read a chart now, the reason takes the place of "Start the read", and a session that opens on a limit sends nothing. A PDF is always offered. With an engine older than 0.62.0, and in a replay, nothing changes. On hds-reader-ui 0.14.0, hds-lib 2.113.0, hds-forms-js 0.83.1.
- Changed: a recording no longer holds the key's use of the day.

## [0.5.1] - 2026-12-03
- Fixed: the counts said "read outside the truth"; a box seen but not read counts there too, so they say "outside the truth".

## [0.5.0] - 2026-12-03
- Changed: the score is the Reader's own rule now (hds-reader-ui 0.13.0 `hds-reader-ui/score`, checked on HDS3's parity vectors, plan 148 H4): each written box of the truth is exact, partly (right parts), wrong, not read, not read (must ask) or absent, and a box read where the truth has nothing is outside. "To check" is gone: a value the Reader flags is scored like any other (with every value flagged, the old score had no right box at all). A truth file may say `mustAsk` on a day. The score of a run saved before is not shown or compared any more; its recording and decisions stay, and replaying it scores it again.

## [0.4.3] - 2026-12-03
- Added: in the Chat view, "See everything" under the document's state opens every question and value of the document at once, as the webapp's chat does (hds-reader-ui 0.12.0). Same run: values decided there are local, questions go to the session.

## [0.4.2] - 2026-12-03
- Fixed: replaying the live preset, the first answer ("Yes, it is mine") ended the run with `ReplayMismatchError` and the Chat view said "Could not be read". An answer the recording does not hold is now refused and said so, on both sides, and the run stays usable (hds-reader-ui 0.11.0). The Chat view's note no longer says there is no identity question.

## [0.4.1] - 2026-12-03
- Fixed: a row's day says which box it is for ("Row 1, day of box 8:"), on `hds-reader-ui` 0.10.1: the day asked is the marked box's, not always the row's first.

## [0.4.0] - 2026-12-03
- Added: a "Chat view" tab in the document zone, next to the digital chart: the run as her chat with the Reader would show it (hds-reader-ui 0.10.0 `ReaderThread`, plan 148 phase 6). It shares the run, so a decision or a row day taken on either side shows on both. A simulation over the session, said on the tab.

## [0.3.6] - 2026-12-03
- Added: under the row days, "Proposed days, to check before saving": each row's pre-filled day with its box cut from the chart and outlined, and one button to save them all (hds-reader-ui 0.9.0 `ProposedRowDays`, data-model 4.73.0 R3). Sent top-down; the first refusal stops the rest. A PDF shows no crop, so its rows are saved one by one.

## [0.3.5] - 2026-12-03
- Changed: on `hds-lib` 2.108.1 (data-model 4.73.0: a printed day's year from the nearest row with a day, else the first day; never today's), `hds-forms-js` 0.81.0 (a row's pre-filled day says where it comes from) and `hds-reader-ui` 0.8.0 (no row dated by itself, R3 "No day without her act"; the trainer never did).

## [0.3.4] - 2026-12-02
- Fixed: on `hds-lib` 2.107.1: a row's pre-filled day from its printed day and month no longer takes today's year when no row above is dated (an older chart was offered this year's days); with no first day given, nothing is pre-filled. Also on `hds-reader-ui` 0.7.1 (a printed date is never dated for her; the trainer never dates rows itself).

## [0.3.3] - 2026-12-02
- Changed: on `hds-reader-ui` 0.7.0: a live read's steps say how far the Reader is ("Reading… · 3 of 12 rows read") once the engine sends progress (0.57.0), and the practice charts are redrawn at 2000×1400, large enough for the Reader to read (with their new truth).
- Changed: `hds-lib` 2.106.0 and `hds-forms-js` 0.80.1, the versions hds-reader-ui 0.7.0 needs.

## [0.3.2] - 2026-12-02
- Changed: on `hds-lib` 2.105.0, whose reader session accepts bytes from any realm (B-2026-12-02-14); the replay placeholder no longer copies its bytes into this realm's array.
- Changed: on `hds-reader-ui` 0.5.4: the reading steps say why the Reader holds a copy (daily limit, busy, paused).

## [0.3.1] - 2026-12-02
- Fixed: "End the session" in a replay of the live preset showed `ReplayMismatchError`. Now on `hds-reader-ui` 0.5.3, whose replay skips the recorder's extra reads.

## [0.3.0] - 2026-12-02
- Added: replay presets, each a bundled recording with its synthetic picture. "Live — synthetic handwritten chart (engine
  0.55.1)" replays `hds-reader-ui`'s first live recording (`live-s-creighton-0003.json`, KB 0.21.0) on the picture it
  read (`s-creighton-0003-handwritten.png`), so the control screen shows the real boxes on the real image; the
  hand-written presets stay on the synthetic grid.
- Added: "The Reader's questions" lists every question of the session. A row's day points at the rows' first days;
  every other code hds-forms-js answers (`is-this-yours`, the date and choice questions) is its `QuestionCard`; any other
  code says "Not supported here yet".
- Changed: on `hds-reader-ui` 0.5.1. The picture's boxes and tones come from its `PictureSync` (page 1, the trainer's
  "Row n, box d" labels); the trainer's own `toneOf`, `PictureSync` and box-key parsing are gone.
- Tests: the live preset replays end to end (cells, boxes on page 1, the four questions), its recording is the read of
  its picture (SHA-256), no bundled recording holds a key or a document's bytes.

## [0.2.2] - 2026-12-02
- Fixed: live sessions no longer ask for the chart kind alone, which the engine (v0.55) refuses. They open every kind the key may read.
- Changed: on `hds-reader-ui` 0.4.1. The row days' save button reads "Confirm" on the suggested day, and rows the Reader did not keep are asked again.

## [0.2.1] - 2026-12-02
- Fixed: after a row-day answer, the rows' first days showed "unknown": now on `hds-reader-ui` 0.2.3, `RowDays` takes
  the run's conversation and reads a dated row's start day from its values (the session drops the answer).

## [0.2.0] - 2026-12-02
- Added: Creighton control screen on `hds-reader-ui` 0.2.1: `Workspace` (picture | tasks | digital chart), `Picture`
  with the boxes read and their states, `RowDays` for the rows' first days, hds-forms-js `ChartReview` with its
  selection shared with the picture and its day panel in the tasks zone. Row-day answers go to the session; confirm,
  correct and set aside stay in a local decision store (`sessionActions`). `busy`, on-hold, error codes and the
  engine / KB versions are shown; "End the session" and leaving the screen delete the session.
- Added: live runs through `createReaderClient` (endpoint from the settings, `/reader` through the dev proxy, key in
  memory), with an optional recording downloaded as JSON (`hds-reader-recording/1`: never the key, never the
  document's bytes). `training` is never sent.
- Added: replay of the bundled synthetic recordings, of a picked recording file or of a saved run.
- Added: score against a truth file (the practice charts' `truth.json`, or a picked one in the same format): per box
  read vs truth (right / wrong / not read / to check) and the codes kept by the decisions, run-to-run comparison.
  `src/score/` is the trainer's own until `hds-reader-ui/score` (HDS3 parity vectors, H4).
- Added: corrections export (H6) as `creighton-corrections-<chartIdHash8>.json`, codes only, for HDS3.
- Added: saved runs in IndexedDB (recording, decisions, score), export and import as JSON; real runs stay local.
- Changed: the three-zone placeholder is gone; the intake shows a thumbnail of the picked image.
- Deps: `hds-reader-ui` 0.2.1, `hds-forms-js` 0.78.1, `hds-feminine-cycle-ui` 0.21.1, `pdfjs-dist` 6.4.299 (git tags).

## [0.1.0] - 2026-12-02
- Added: scaffold (React 19, Vite, Tailwind v4, hds-style), English and French texts on hds-lib's locale.
- Added: settings panel: Reader endpoint (demo Reader, or `/reader` through the dev proxy), app key held in memory with
  an opt-in "remember" on backloop.dev and the trainer's own hostname only, language, live / replay mode.
- Added: document intake (PNG, JPEG, PDF), kept in memory with a preview; nothing is uploaded.
- Added: three-zone placeholder (picture | work | digital chart) for `hds-reader-ui/curation`'s `Workspace`.
- Added: dev server on `reader-trainer.backloop.dev` with a `/reader` proxy to `https://demo-reader-s.datasafe.dev`;
  `public/CNAME` for `demo-reader-trainer.datasafe.dev`; gh-pages deploy scripts and CI.
