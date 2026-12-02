import { isRecording, type Recording } from 'hds-reader-ui/session';
import chartRowDate from 'hds-reader-ui/fixtures/session/chart-row-date.json';
import chartBusyError from 'hds-reader-ui/fixtures/session/chart-busy-error.json';
import practiceTruth from 'hds-reader-ui/fixtures/practice-charts/truth.json';
import syntheticChartUrl from 'hds-reader-ui/fixtures/synthetic-chart.png?url';
import { parseTruth, type TruthChart } from '@/score';

/**
 * What the trainer bundles from hds-reader-ui's fixtures: the synthetic session recordings (hand-written, invented data),
 * the 20 synthetic practice charts' truth, and a synthetic picture shown in replay when no document is picked.
 */

export const FIXTURE_RECORDINGS = ['chart-row-date', 'chart-busy-error'] as const;
export type FixtureRecording = typeof FIXTURE_RECORDINGS[number];

const RECORDINGS: Record<FixtureRecording, unknown> = { 'chart-row-date': chartRowDate, 'chart-busy-error': chartBusyError };

/** A bundled recording, a fresh copy each time (a replay must not change the bundled one). */
export function fixtureRecording (name: FixtureRecording): Recording {
  const r = structuredClone(RECORDINGS[name]);
  if (!isRecording(r)) throw new Error(`fixture ${name} is not a recording`);
  return r;
}

/** The practice charts' truth (`fixtures/practice-charts/truth.json`). */
export const PRACTICE_TRUTH_NAME = 'practice-charts/truth.json';
export function practiceTruthCharts (): TruthChart[] {
  return parseTruth(practiceTruth);
}

/** The synthetic picture (a made-up coloured grid, no codes). */
export const SYNTHETIC_PICTURE_URL: string = syntheticChartUrl;

/** Bytes sent in a replay when no document is picked: the replay never reads them. */
export const REPLAY_PLACEHOLDER = {
  // `Uint8Array.from`: this realm's array (hds-lib checks `instanceof Uint8Array`; a test DOM's TextEncoder gives another realm's)
  bytes: Uint8Array.from(new TextEncoder().encode('hds-reader-trainer replay: no document')),
  mediaType: 'image/png'
};
