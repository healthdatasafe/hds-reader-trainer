import type { TruthCell } from 'hds-reader-ui/score';

/**
 * A truth file: what a chart really holds, box by box. Synthetic charts or the anonymised D38 tables only. Two forms:
 * - a test-chart set's `vectors-truth.json` (hds-reader-bench, plan 128 D109): `{ charts: [{ file, truth: { cells } }] }`,
 *   each cell `row` from 0, `column`, `bleeding`, `code`, `frequency`, `peak`, `mustAsk`;
 * - a list of charts as `hds-reader-ui/fixtures/practice-charts/truth.json`: per chart (`file`) its rows (`row` from 1)
 *   and their days (`cycleDay` = the box's column, `raw` = the code as written, '' for an empty box; optional `mustAsk`).
 */

export interface TruthDay { cycleDay: number; raw: string; date?: string; stamp?: string; mustAsk?: string[] }
export interface TruthRow { row: number; startDate?: string; days: TruthDay[] }
/** A chart's truth: `cells` (a test-chart set's) or `rows` (the list form; empty with `cells`). */
export interface TruthChart { file: string; seed?: number; rows: TruthRow[]; cells?: TruthCell[] }

export class TruthFormatError extends Error {
  constructor (message: string) {
    super(message);
    this.name = 'TruthFormatError';
  }
}

const isObject = (x: unknown): x is Record<string, unknown> => x != null && typeof x === 'object' && !Array.isArray(x);

/** The charts of a truth file; throws `TruthFormatError` when it is not one. */
export function parseTruth (json: unknown): TruthChart[] {
  if (isObject(json) && Array.isArray(json.charts)) {
    if (json.charts.length === 0) throw new TruthFormatError('a test-chart set with no chart');
    return json.charts.map((c, i) => chartOfCells(c, i));
  }
  if (!Array.isArray(json)) throw new TruthFormatError('a truth file is a list of charts, or a test-chart set with "charts"');
  return json.map((c, i) => {
    if (!isObject(c) || typeof c.file !== 'string' || !Array.isArray(c.rows)) throw new TruthFormatError(`chart ${i + 1}: needs "file" and "rows"`);
    const rows = c.rows.map((r, j) => {
      if (!isObject(r) || typeof r.row !== 'number' || !Array.isArray(r.days)) throw new TruthFormatError(`chart ${c.file}, row ${j + 1}: needs "row" and "days"`);
      const days = r.days.map((d, k) => {
        if (!isObject(d) || typeof d.cycleDay !== 'number' || typeof d.raw !== 'string') throw new TruthFormatError(`chart ${c.file}, row ${r.row}, day ${k + 1}: needs "cycleDay" and "raw"`);
        return { cycleDay: d.cycleDay, raw: d.raw, ...(typeof d.stamp === 'string' ? { stamp: d.stamp } : {}), ...(Array.isArray(d.mustAsk) ? { mustAsk: d.mustAsk.filter((x): x is string => typeof x === 'string') } : {}) };
      });
      return { row: r.row, days };
    });
    return { file: c.file, ...(typeof c.seed === 'number' ? { seed: c.seed } : {}), rows };
  });
}

const BLEEDING = ['H', 'M', 'L', 'VL', 'B'];
const isCount = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;

/** A test-chart set's chart: its `file` and `truth.cells` (H4 form). */
function chartOfCells (c: unknown, i: number): TruthChart {
  const cells = isObject(c) && isObject(c.truth) ? c.truth.cells : undefined;
  if (!isObject(c) || typeof c.file !== 'string' || !Array.isArray(cells)) throw new TruthFormatError(`chart ${i + 1}: needs "file" and "truth.cells"`);
  return {
    file: c.file,
    rows: [],
    cells: cells.map((x, k) => {
      if (!isObject(x) || !isCount(x.row) || !isCount(x.column)) throw new TruthFormatError(`chart ${c.file}, cell ${k + 1}: needs "row" and "column"`);
      const bleeding = Array.isArray(x.bleeding) ? x.bleeding.filter((b): b is string => typeof b === 'string' && BLEEDING.includes(b)) : [];
      return {
        row: x.row,
        column: x.column,
        ...(bleeding.length > 0 ? { bleeding } : {}),
        ...(typeof x.code === 'string' ? { code: x.code } : {}),
        ...(typeof x.frequency === 'string' ? { frequency: x.frequency } : {}),
        ...(x.peak === true ? { peak: true } : {}),
        ...(Array.isArray(x.mustAsk) ? { mustAsk: x.mustAsk.filter((m): m is string => typeof m === 'string') } : {})
      };
    })
  };
}

/** The chart of a truth file whose `file` is this document's name (its last path part, case ignored). */
export function truthFor (charts: readonly TruthChart[], documentName: string | null | undefined): TruthChart | null {
  if (documentName == null) return null;
  const base = documentName.split(/[\\/]/).pop()?.toLowerCase() ?? '';
  return charts.find((c) => c.file.toLowerCase() === base) ?? null;
}
