import type { DraftView } from 'hds-lib';
import { boxesOf, cellOfBox, eventOf, notationOfValues, partsOfNotation, sameParts, scoreChart, truthCellsOf, type DraftBox, type DraftPart, type ScoreParts, type Verdict as RuleVerdict } from 'hds-reader-ui/score';
import type { ValueDecision } from 'hds-reader-ui/session';
import type { TruthChart } from './truth';

/**
 * A read scored box by box against a truth chart, by `hds-reader-ui/score` (the Reader's own rule, HDS3's spec and parity
 * vectors, plan 148 H4). Here: what the operator kept, and the rows as the screen shows them.
 *
 * - The truth's written boxes have the rule's verdict; a draft box elsewhere is `outside`. Page 1 only, the truth's chart.
 * - The operator's decisions give the code kept (`confirm`: as read, `correct`: the correction, the others: nothing),
 *   right, wrong or still undecided.
 */

export type Verdict = 'exact' | 'partly' | 'wrong' | 'not-read' | 'must-ask' | 'absent' | 'outside';
export type KeptVerdict = 'right' | 'wrong' | 'undecided';

const VERDICT_OF: Record<RuleVerdict, Verdict> = {
  exact: 'exact',
  'partly (right parts)': 'partly',
  WRONG: 'wrong',
  'not-read': 'not-read',
  'not-read (must ask)': 'must-ask',
  absent: 'absent'
};

export interface CellScore {
  page: number;
  row: number;
  column: number;
  /** The truth's code, normalised ('' for a box with nothing written) */
  truth: string;
  /** The code read, normalised; null when nothing was read */
  read: string | null;
  verdict: Verdict;
  /** The code kept by the decisions; null when none is kept or none taken */
  kept: string | null;
  keptVerdict: KeptVerdict;
}

export interface ScoreCounts {
  /** The truth's written boxes */
  cells: number;
  exact: number;
  partly: number;
  wrong: number;
  notRead: number;
  mustAsk: number;
  absent: number;
  /** Boxes read where the truth has nothing written; not in `cells` */
  outside: number;
  kept: { right: number; wrong: number; undecided: number };
}

export interface ChartScore {
  /** The truth chart's `file` */
  truthFile: string;
  cells: CellScore[];
  counts: ScoreCounts;
}

/** A code as shown: upper case, one space between tokens, a stamp in brackets left out. */
export function normalizeCode (code: string | null | undefined): string {
  if (code == null) return '';
  return code.replace(/\([^)]*\)/g, ' ').trim().split(/\s+/).filter((x) => x !== '').join(' ').toUpperCase();
}

const keyOf = (page: number, row: number, column: number): string => `${page}:${row}:${column}`;
const codeOf = (events: Array<{ streamIds: string[]; content: unknown }>): string | null => {
  const n = normalizeCode(notationOfValues(events));
  return n === '' ? null : n;
};

function keptOf (parts: readonly DraftPart[], by: Map<string, ValueDecision>): { decided: boolean; kept: string | null } {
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

/** A truth cell's parts as written on a chart: bleeding, code, frequency, `P` for the peak. */
const textOfParts = (c: ScoreParts): string => [...(c.bleeding ?? []), c.code, c.frequency, c.peak === true ? 'P' : undefined].filter((x) => x != null && x !== '').join(' ');

/** A read's draft and decisions scored against a truth chart. */
export function scoreRun (view: DraftView | null | undefined, truth: TruthChart, decisions: readonly ValueDecision[] = []): ChartScore {
  const boxes = boxesOf(view);
  const by = new Map(decisions.map((d) => [d.candidateId, d]));
  const at = new Map(boxes.map((b) => [keyOf(1, b.row, b.column), b]));
  const truthCells = truth.cells ?? truthCellsOf(truth);
  // the truth as shown: as written (the list form), else its parts in the chart's order
  const raw = truth.cells != null
    ? new Map(truth.cells.map((c) => [keyOf(1, c.row + 1, c.column), normalizeCode(textOfParts(c))] as const))
    : new Map(truth.rows.flatMap((r) => r.days.map((d) => [keyOf(1, r.row, d.cycleDay), normalizeCode(d.raw)] as const)));
  const scored = scoreChart({ cells: boxes.map(cellOfBox) }, { cells: truthCells });

  const cellAt = (row: number, column: number, verdict: Verdict): CellScore => {
    const key = keyOf(1, row, column);
    const box: DraftBox | undefined = at.get(key);
    const t = raw.get(key) ?? '';
    const read = codeOf((box?.parts ?? []).flatMap((p) => eventOf(p.proposal)));
    const k = box == null ? { decided: false, kept: null } : keptOf(box.parts, by);
    const keptVerdict: KeptVerdict = !k.decided ? 'undecided' : sameParts(partsOfNotation(k.kept), partsOfNotation(t)) ? 'right' : 'wrong';
    return { page: 1, row, column, truth: t, read, verdict, kept: k.kept, keptVerdict };
  };
  const cells = [
    ...truthCells.map((c, i) => cellAt(c.row + 1, c.column, VERDICT_OF[scored.boxes[i]])),
    ...scored.outside.map((g) => cellAt(g.row, g.column, 'outside'))
  ].sort((a, b) => a.row - b.row || a.column - b.column);
  return { truthFile: truth.file, cells, counts: countsOf(cells) };
}

export function countsOf (cells: readonly CellScore[]): ScoreCounts {
  const n = (f: (c: CellScore) => boolean) => cells.filter(f).length;
  const of = (v: Verdict) => n((c) => c.verdict === v);
  return {
    cells: cells.length - of('outside'),
    exact: of('exact'),
    partly: of('partly'),
    wrong: of('wrong'),
    notRead: of('not-read'),
    mustAsk: of('must-ask'),
    absent: of('absent'),
    outside: of('outside'),
    kept: { right: n((c) => c.keptVerdict === 'right'), wrong: n((c) => c.keptVerdict === 'wrong'), undecided: n((c) => c.keptVerdict === 'undecided') }
  };
}

/** Whether a kept score is one of this rule (a run saved before 0.5.0 holds the older rule's: not shown, not compared). */
export const isScore = (s: unknown): s is ChartScore => {
  const x = s as ChartScore | null | undefined;
  return x != null && Array.isArray(x.cells) && typeof x.counts?.exact === 'number' && typeof x.counts.outside === 'number';
};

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
