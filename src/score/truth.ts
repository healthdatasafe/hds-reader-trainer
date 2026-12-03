/**
 * A truth file: what a chart really holds, box by box. Same format as `hds-reader-ui/fixtures/practice-charts/truth.json`:
 * one entry per chart (`file`), its rows (`row`, `startDate`) and their days (`cycleDay` = the box's column, `raw` = the
 * code as written, '' for an empty box; `stamp`; optional `mustAsk`, why the Reader should ask rather than read). Synthetic charts or the anonymised D38 tables only.
 */

export interface TruthDay { cycleDay: number; raw: string; date?: string; stamp?: string; mustAsk?: string[] }
export interface TruthRow { row: number; startDate?: string; days: TruthDay[] }
export interface TruthChart { file: string; seed?: number; rows: TruthRow[] }

export class TruthFormatError extends Error {
  constructor (message: string) {
    super(message);
    this.name = 'TruthFormatError';
  }
}

const isObject = (x: unknown): x is Record<string, unknown> => x != null && typeof x === 'object' && !Array.isArray(x);

/** The charts of a truth file; throws `TruthFormatError` when it is not one. */
export function parseTruth (json: unknown): TruthChart[] {
  if (!Array.isArray(json)) throw new TruthFormatError('a truth file is a list of charts');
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

/** The chart of a truth file whose `file` is this document's name (its last path part, case ignored). */
export function truthFor (charts: readonly TruthChart[], documentName: string | null | undefined): TruthChart | null {
  if (documentName == null) return null;
  const base = documentName.split(/[\\/]/).pop()?.toLowerCase() ?? '';
  return charts.find((c) => c.file.toLowerCase() === base) ?? null;
}
