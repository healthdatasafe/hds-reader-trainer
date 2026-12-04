import { isRecording, type Recording } from 'hds-reader-ui/session';
import chartRowDate from 'hds-reader-ui/fixtures/session/chart-row-date.json';
import chartBusyError from 'hds-reader-ui/fixtures/session/chart-busy-error.json';
import liveCreighton0003 from 'hds-reader-ui/fixtures/session/live-s-creighton-0003.json';
import testChartsTruthJson from '@/fixtures/creighton-v1/vectors-truth.json';
import syntheticChartUrl from 'hds-reader-ui/fixtures/synthetic-chart.png?url';
import creighton0003Url from 'hds-reader-ui/fixtures/reader-charts/s-creighton-0003-handwritten.png?url';
import { parseTruth, type TruthChart } from '@/score';

/**
 * What the trainer bundles from hds-reader-ui's fixtures: the synthetic session recordings, each a replay preset with the
 * synthetic picture it was read from (the live one) or shown with (the hand-written ones, UI replays: not reading
 * evidence, D109). And the truth of hds-reader-bench's generated test-chart set v1 (plan 128 D109).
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

/** The truth of the generated test charts, set v1 (`chart-v1-01.jpg` to `chart-v1-20.jpg`): the default. */
export const TEST_CHARTS_TRUTH_NAME = 'creighton-v1/vectors-truth.json';
export function testChartsTruth (): TruthChart[] {
  return parseTruth(testChartsTruthJson);
}

/** Bytes sent in a replay when no document is picked: the replay never reads them. */
export const REPLAY_PLACEHOLDER = {
  bytes: new TextEncoder().encode('hds-reader-trainer replay: no document'),
  mediaType: 'image/png'
};
