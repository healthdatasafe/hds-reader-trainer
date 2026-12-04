# HDS Reader trainer

A standalone web app to **train and test the HDS Reader**: load a document, run a read, control the draft cell by cell,
answer the Reader's questions, keep corrections, score a read against a known truth, and replay saved reads. The first
component is the control of **Creighton charts**.

Live: <https://demo-reader-trainer.datasafe.dev> (gh-pages).

## Status (0.3.0)

Creighton control, live and in replay, built on [`hds-reader-ui`](https://github.com/healthdatasafe/hds-reader-ui-js)
(session client, record/replay, decision store, workspace, picture and its sync with the chart, row days) and
hds-forms-js `ChartReview` and `QuestionCard`. Live
reads need a demo app key (from HDS3); until the session API answers CORS for the trainer's origins, live reads go
through the dev server's `/reader` proxy and the deployed site is replay-only.

## Data rule

**Synthetic charts or the anonymised D38 tables only.** The trainer reads documents picked from the local disk; their
bytes stay in the browser's memory and are sent only by a live read, to the Reader endpoint. Never load another real
document (but see [Label pictures](#label-pictures), which sends nothing), and never commit a real document or a recorded read of one (`local/` is gitignored for that purpose). Only
synthetic recordings may become fixtures.

## How to use

### Replay (no key, nothing sent)

1. Settings → Mode → **Replay**.
2. Run → pick a **preset** (a bundled synthetic recording with its picture), or a **recording file**
   (`hds-reader-recording/1`, downloaded from a live run), or **Replay** on a saved run. Without a picked document, the
   preset's picture is shown (the synthetic grid for a file or a saved run).

   | Preset | Recording | Picture |
   |---|---|---|
   | Live — synthetic handwritten chart (engine 0.55.1) | `live-s-creighton-0003.json`: a live read on the demo Reader, KB 0.21.0, about 90 boxes, an `is-this-yours` and three rows' days asked | `s-creighton-0003-handwritten.png`, the picture it read |
   | UI replay, made up — a row's day asked then answered | `chart-row-date.json` (invented, no read) | `synthetic-chart.png` |
   | UI replay, made up — refused `busy`, then failing | `chart-busy-error.json` (invented, no read) | `synthetic-chart.png` |

   The two UI replays exercise the screens only: they are no evidence of what the Reader reads (plan 128 D109).
3. **Start the read**. The real hds-lib session client runs against the recording (202 → poll → answer), so the screen
   behaves as live. A request the recording did not make stops the replay with an error.

### Live

1. Settings → endpoint (`https://demo-reader-s.datasafe.dev`, or **Dev proxy (/reader)** on the dev server), paste the
   **app key** (held in memory), Mode → **Live**.
2. Document → pick a generated test chart (hds-reader-bench's set v1, `chart-v1-01.jpg` to `chart-v1-20.jpg`) or a D38
   table. Only those, and real charts, are evidence of what the Reader reads (plan 128 D109); the old practice charts are not.
3. Run → keep **Record this run** to be able to download the recording (never the key, never the bytes).
4. **Start the read**. When the Reader says it would not read a chart now (its limit, or a pause), the reason takes the
   button's place, and nothing is sent; it comes back by itself. `busy` (another read runs) shows as its own state with **Try again**; **End the session** deletes
   it on the Reader (leaving the screen does too).

### Control

- The tasks zone: the run's state, the **rows' first days** (answered through the session), then the selected day's
  panel (Confirm / Change / Not on my chart). Value decisions are kept here, in a local decision store: the session API
  takes answers only.
- **The Reader's questions**: every question of the session. A row's day is answered under the rows' first days; the
  other codes hds-forms-js knows (`is-this-yours`, `which-date`, `which-document-date`, `which-column-date`,
  `which-page-date`, `which-specimen`, `which-unit`, `which-analyte`, `is-fasting`, `which-document-kind`) show as its
  `QuestionCard` and are answered through the session; any other code is listed as "Not supported here yet". In replay,
  an answer the recording did not make is refused and said so; the run stays where it was.
- The picture: the boxes read, coloured by state (`hds-reader-ui` `PictureSync`, page 1); a click selects the day in
  the digital chart, and the other way round.
- **Chat view** (a tab beside the digital chart): the same run as her chat with the Reader would show it, with "See
  everything" for every question and value at once. A simulation over the session: no proposed document, no check
  against her record; values decided there are local, as on the control screen.
- **Export the corrections**: `creighton-corrections-<chartIdHash8>.json`, per box the code read and the code kept,
  codes only (no picture, no date, no text), with the chart file's SHA-256 and the engine and KB versions. It goes to
  HDS3, under `_local/artifacts/` (gitignored).
- **Download the recording** (live) and **Save this run** (in this browser's IndexedDB).

### Score

- The truth of the generated test charts, set v1 (`src/fixtures/creighton-v1/vectors-truth.json`, hds-reader-bench's
  `vectors-truth.json`, H4 form), is loaded by default; a truth file in the same form, or in the practice charts' list form, can be
  picked. The chart is found by the document's file name, or chosen.
- Per written box of the truth: **exact / partly (right parts) / wrong / not read / not read (must ask) / absent**; a box
  read, or seen but not read, where the truth has nothing is **outside**. And the code kept by the decisions (right / wrong / undecided).
- **Saved runs**: pick A and B to compare two runs (counts and the boxes that changed); export all or import as JSON.
  Never commit real runs.
- The rule is `hds-reader-ui/score`'s, the Reader's own, checked on HDS3's parity vectors. A session's draft lists no
  empty box, so a box read as empty scores absent.

### Label pictures

The **Label pictures** link (`#label`, a new tab) is for the chart check's label study (plan 149): choose labeller A or
B, open local pictures (files or a folder), and answer for each "whole, flat, legible chart of this form": **yes**, or
**no** with the reason (cut, blurred, dark, covered, not a chart, other). A click on the picture shows its own pixels.

- The pictures are only shown: the screen sends and stores none. The study's real pictures may be opened there, and
  only there; they never go to a live read or to the repo.
- The order is the pictures' SHA-256 and no file name is shown, so a labeller does not see where one comes from.
- The answers stay in this browser (by SHA-256, per labeller). **Export the labels** gives `chart-labels-<A|B>.json`
  (`hds-chart-labels/1`): counts, and per picture its SHA-256, its width and height as shown, the answer and the reason.
  An export can be loaded again, by the same labeller, to carry on; an answer already in the browser stays.

## Settings

- **Reader endpoint**: `https://demo-reader-s.datasafe.dev` by default, or `/reader`, which the dev server forwards to
  the demo Reader (same origin, until the session API answers CORS for the trainer's origins).
- **App key**: pasted at runtime, never bundled, never logged, never put in a URL. Held in the tab's memory by default.
  "Remember on this device" writes it to `localStorage`, offered only on a `*.backloop.dev` dev server and on
  `demo-reader-trainer.datasafe.dev` (an origin no other app shares; a `*.github.io` origin is shared by every project
  page).
- **Language**: English or French (texts through hds-lib's `localizeText`, like hds-forms-js).
- **Mode**: `live` (reads on the Reader) or `replay` (saved reads, nothing sent).

The HDS model is loaded at start (the digital chart's labels and notation); `training` is never sent to the Reader.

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
