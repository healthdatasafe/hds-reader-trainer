import { isRecording, type Recording } from 'hds-reader-ui/session';
import chartRowDate from 'hds-reader-ui/fixtures/session/chart-row-date.json';
import chartBusyError from 'hds-reader-ui/fixtures/session/chart-busy-error.json';
import liveCreighton0003 from 'hds-reader-ui/fixtures/session/live-s-creighton-0003.json';
import practiceTruth from 'hds-reader-ui/fixtures/practice-charts/truth.json';
import syntheticChartUrl from 'hds-reader-ui/fixtures/synthetic-chart.png?url';
import creighton0003Url from 'hds-reader-ui/fixtures/reader-charts/s-creighton-0003-handwritten.png?url';
import { parseTruth, type TruthChart } from '@/score';

/**
 * What the trainer bundles from hds-reader-ui's fixtures: the synthetic session recordings, each a replay preset with the
 * synthetic picture it was read from (the live one) or shown with (the hand-written ones), the 20 synthetic practice
 * charts' truth.
 */

/** The synthetic picture (a made-up coloured grid, no codes). */
export const SYNTHETIC_PICTURE_URL: string = syntheticChartUrl;

/** A bundled recording with its picture. `name`: the text key `fixture.<name>` and the label of the run. */
interface Preset { recording: unknown; pictureUrl: string }

const PRESETS = {
  // a live read of a synthetic handwritten chart on the demo engine 0.55.1 (KB 0.21.0): its anchors point into this picture
  'live-s-creighton-0003': { recording: liveCreighton0003, pictureUrl: creighton0003Url as string },
  // hand-written recordings: invented data, shown on the synthetic picture
  'chart-row-date': { recording: chartRowDate, pictureUrl: SYNTHETIC_PICTURE_URL },
  'chart-busy-error': { recording: chartBusyError, pictureUrl: SYNTHETIC_PICTURE_URL }
} satisfies Record<string, Preset>;

export type FixtureRecording = keyof typeof PRESETS;
/** The presets, in the order offered. */
export const FIXTURE_RECORDINGS = Object.keys(PRESETS) as FixtureRecording[];

/** A bundled recording, a fresh copy each time (a replay must not change the bundled one). */
export function fixtureRecording (name: FixtureRecording): Recording {
  const r = structuredClone(PRESETS[name].recording);
  if (!isRecording(r)) throw new Error(`fixture ${name} is not a recording`);
  return r;
}

/** The picture a preset is shown on. */
export function fixturePicture (name: FixtureRecording): string {
  return PRESETS[name].pictureUrl;
}

/** The practice charts' truth (`fixtures/practice-charts/truth.json`). */
export const PRACTICE_TRUTH_NAME = 'practice-charts/truth.json';
export function practiceTruthCharts (): TruthChart[] {
  return parseTruth(practiceTruth);
}

/** Bytes sent in a replay when no document is picked: the replay never reads them. */
export const REPLAY_PLACEHOLDER = {
  // `Uint8Array.from`: this realm's array (hds-lib checks `instanceof Uint8Array`; a test DOM's TextEncoder gives another realm's)
  bytes: Uint8Array.from(new TextEncoder().encode('hds-reader-trainer replay: no document')),
  mediaType: 'image/png'
};
