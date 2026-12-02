import type { DraftView } from 'hds-lib';
import { notationOf } from 'hds-reader-ui/creighton';
import type { ValueDecision } from 'hds-reader-ui/session';
import type { TruthChart } from './truth';

/**
 * A read scored box by box against a truth chart.
 *
 * TODO(plan 148 H4): replace by hds-reader-ui/score once HDS3 parity vectors (H4) land. Written here from the truth
 * file's format and the session API's draft only; the Reader's own scoring is not copied.
 *
 * The rule:
 * - a box is the draft's values with the same page, row and column (`grid`), page 1 being the truth's chart; values
 *   replaced or set aside by the Reader are not part of it (after a row's day is answered, the undated values are
 *   dropped and their dated replacements come in);
 * - its code is the paper notation of its values (bleeding letter, code and frequency, P), compared with the truth's
 *   `raw` once both are normalised (upper case, single spaces, a stamp in brackets left out);
 * - `not-read`: nothing read where the truth has a code; `to-check`: read, but the Reader flagged a value (`status` not
 *   `clear`); `right` / `wrong`: read with confidence, the same code or not. A box empty in the truth and read as empty
 *   is not counted;
 * - the operator's decisions give the code kept (`confirm`: as read, `correct`: the correction, the others: nothing),
 *   right, wrong or still undecided.
 */

export type Verdict = 'right' | 'wrong' | 'not-read' | 'to-check';
export type KeptVerdict = 'right' | 'wrong' | 'undecided';

export interface CellScore {
  page: number;
  row: number;
  column: number;
  /** The truth's code, normalised ('' for an empty box) */
  truth: string;
  /** The code read, normalised; null when nothing was read */
  read: string | null;
  verdict: Verdict;
  /** Whether the code read is the truth's (also for a box `to-check`) */
  readMatches: boolean;
  /** The code kept by the decisions; null when none is kept or none taken */
  kept: string | null;
  keptVerdict: KeptVerdict;
}

export interface ScoreCounts {
  cells: number;
  right: number;
  wrong: number;
  notRead: number;
  toCheck: number;
  kept: { right: number; wrong: number; undecided: number };
}

export interface ChartScore {
  /** The truth chart's `file` */
  truthFile: string;
  cells: CellScore[];
  counts: ScoreCounts;
}

/** A code as compared: upper case, one space between tokens, a stamp in brackets left out. */
export function normalizeCode (code: string | null | undefined): string {
  if (code == null) return '';
  return code.replace(/\([^)]*\)/g, ' ').trim().split(/\s+/).filter((x) => x !== '').join(' ').toUpperCase();
}

interface DraftPart {
  candidateId: string;
  status?: string;
  reason?: string;
  state?: string;
  replaces?: string;
  grid?: { row?: unknown; column?: unknown };
  anchor?: { page?: unknown };
  proposal?: { itemKey?: unknown; content?: unknown };
}

interface Box { page: number; row: number; column: number; parts: DraftPart[] }

const NOT_COUNTED = new Set(['replaced']);
const keyOf = (page: number, row: number, column: number): string => `${page}:${row}:${column}`;

/** The draft's boxes by `page:row:column`. */
export function boxesOf (view: DraftView | null | undefined): Map<string, Box> {
  const values = ((view?.values ?? []) as unknown as DraftPart[])
    .filter((v) => Number.isInteger(v?.grid?.row) && Number.isInteger(v?.grid?.column) && !NOT_COUNTED.has(v.state ?? ''));
  const replaced = new Set(values.map((v) => v.replaces).filter((x): x is string => typeof x === 'string'));
  const boxes = new Map<string, Box>();
  for (const v of values) {
    if (replaced.has(v.candidateId)) continue;
    const page = typeof v.anchor?.page === 'number' ? v.anchor.page : 1;
    const row = v.grid!.row as number;
    const column = v.grid!.column as number;
    const key = keyOf(page, row, column);
    const box = boxes.get(key) ?? { page, row, column, parts: [] };
    box.parts.push(v);
    boxes.set(key, box);
  }
  return boxes;
}

const eventOf = (p: { itemKey?: unknown; content?: unknown } | undefined) =>
  typeof p?.itemKey === 'string' ? [{ streamIds: [p.itemKey], content: p.content }] : [];

function codeOf (events: Array<{ streamIds: string[]; content: unknown }>): string | null {
  if (events.length === 0) return null;
  let code: string;
  try { code = notationOf(events); } catch { return '?'; }
  const n = normalizeCode(code);
  return n === '' ? null : n;
}

function keptOf (parts: DraftPart[], by: Map<string, ValueDecision>): { decided: boolean; kept: string | null } {
  const decided = parts.some((p) => by.has(p.candidateId));
  if (!decided) return { decided: false, kept: null };
  const events = parts.flatMap((p) => {
    const d = by.get(p.candidateId);
    if (d?.action === 'confirm') return eventOf(p.proposal);
    if (d?.action === 'correct') return eventOf(d.correction as { itemKey?: unknown; content?: unknown } | undefined);
    return [];
  });
  return { decided: true, kept: codeOf(events) };
}

/** A read's draft and decisions scored against a truth chart. */
export function scoreRun (view: DraftView | null | undefined, truth: TruthChart, decisions: readonly ValueDecision[] = []): ChartScore {
  const boxes = boxesOf(view);
  const by = new Map(decisions.map((d) => [d.candidateId, d]));
  const truthCodes = new Map<string, string>();
  for (const r of truth.rows) for (const d of r.days) truthCodes.set(keyOf(1, r.row, d.cycleDay), normalizeCode(d.raw));

  const keys = new Set([...truthCodes.keys(), ...boxes.keys()]);
  const cells: CellScore[] = [];
  for (const key of keys) {
    const [page, row, column] = key.split(':').map(Number);
    const t = truthCodes.get(key) ?? '';
    const box = boxes.get(key);
    const readParts = (box?.parts ?? []).filter((p) => p.proposal != null);
    const read = codeOf(readParts.flatMap((p) => eventOf(p.proposal)));
    const k = box == null ? { decided: false, kept: null } : keptOf(box.parts, by);
    // an empty box read as empty is not counted, unless the operator kept a code on it
    if (read == null && t === '' && k.kept == null) continue;
    const readMatches = (read ?? '') === t;
    const flagged = readParts.some((p) => p.status !== 'clear');
    const verdict: Verdict = read == null ? (t === '' ? 'right' : 'not-read') : flagged ? 'to-check' : readMatches ? 'right' : 'wrong';
    const keptVerdict: KeptVerdict = !k.decided ? 'undecided' : (k.kept ?? '') === t ? 'right' : 'wrong';
    cells.push({ page, row, column, truth: t, read, verdict, readMatches, kept: k.kept, keptVerdict });
  }
  cells.sort((a, b) => a.page - b.page || a.row - b.row || a.column - b.column);
  return { truthFile: truth.file, cells, counts: countsOf(cells) };
}

export function countsOf (cells: readonly CellScore[]): ScoreCounts {
  const n = (f: (c: CellScore) => boolean) => cells.filter(f).length;
  return {
    cells: cells.length,
    right: n((c) => c.verdict === 'right'),
    wrong: n((c) => c.verdict === 'wrong'),
    notRead: n((c) => c.verdict === 'not-read'),
    toCheck: n((c) => c.verdict === 'to-check'),
    kept: { right: n((c) => c.keptVerdict === 'right'), wrong: n((c) => c.keptVerdict === 'wrong'), undecided: n((c) => c.keptVerdict === 'undecided') }
  };
}

export interface CellChange {
  page: number;
  row: number;
  column: number;
  truth: string;
  a: { read: string | null; verdict: Verdict } | null;
  b: { read: string | null; verdict: Verdict } | null;
}

export interface ScoreComparison {
  a: ScoreCounts;
  b: ScoreCounts;
  /** Boxes whose code read or verdict differs between the two runs */
  changed: CellChange[];
  /** The two runs were scored against different truth charts */
  sameTruth: boolean;
}

/** Two runs' scores side by side, and the boxes that changed. */
export function compareScores (a: ChartScore, b: ChartScore): ScoreComparison {
  const at = (s: ChartScore) => new Map(s.cells.map((c) => [keyOf(c.page, c.row, c.column), c]));
  const ma = at(a);
  const mb = at(b);
  const changed: CellChange[] = [];
  for (const key of new Set([...ma.keys(), ...mb.keys()])) {
    const ca = ma.get(key);
    const cb = mb.get(key);
    if (ca != null && cb != null && ca.read === cb.read && ca.verdict === cb.verdict) continue;
    const c = (ca ?? cb)!;
    changed.push({
      page: c.page,
      row: c.row,
      column: c.column,
      truth: c.truth,
      a: ca == null ? null : { read: ca.read, verdict: ca.verdict },
      b: cb == null ? null : { read: cb.read, verdict: cb.verdict }
    });
  }
  changed.sort((x, y) => x.page - y.page || x.row - y.row || x.column - y.column);
  return { a: a.counts, b: b.counts, changed, sameTruth: a.truthFile === b.truthFile };
}
