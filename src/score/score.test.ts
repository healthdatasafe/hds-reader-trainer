import { describe, expect, it } from 'vitest';
import type { DraftView } from 'hds-lib';
import practiceTruth from 'hds-reader-ui/fixtures/practice-charts/truth.json';
import { TEST_CHARTS_TRUTH_NAME, testChartsTruth } from '@/run/fixtures';
import { compareScores, isScore, normalizeCode, parseTruth, scoreRun, truthFor, TruthFormatError } from '@/score';

const mucus = (code: string, frequency?: string) => ({ itemKey: 'body-vulva-mucus-inspect', type: 'vulva-mucus-inspect/9d-vector', content: { vectors: {}, source: { key: 'creighton', sourceData: code, ...(frequency ? { annotations: { frequency } } : {}) } } });
const L = { itemKey: 'body-vulva-bleeding', type: 'ratio/proportion', content: 0.35 };
const PEAK = { itemKey: 'fertility-cycles-peak-day', type: 'activity/plain', content: null };
const value = (id: string, column: number, proposal: unknown, extra: Record<string, unknown> = {}) =>
  ({ candidateId: id, grid: { row: 1, column }, anchor: { page: 1, bbox: [column, 10, 2, 8] }, proposal, status: 'clear', state: 'open', ...extra });
const notRead = (id: string, column: number) => ({ candidateId: id, grid: { row: 1, column }, anchor: { page: 1 }, status: 'unmapped', reason: 'not-read', state: 'open' });
const viewOf = (values: unknown[]): DraftView => ({ documentId: 'd', values, questions: [], notices: [] }) as unknown as DraftView;

/** Row 1 of the synthetic practice chart 1: L 6C X1 | 2W X3 | 2 X2 | 8CK X2 | 8C X2 … 10KL X2 P (box 11) … '' (box 14). */
const draft = (box4: string) => viewOf([
  value('b3', 3, L), value('m3', 3, mucus('6C', 'X1')),
  value('m4', 4, mucus(box4.split(' ')[0], box4.split(' ')[1])),
  value('m5', 5, mucus('2', 'X2'), { status: 'check' }),
  notRead('n6', 6),
  value('r7', 7, mucus('8C', 'X2'), { state: 'replaced' }),
  value('m11', 11, mucus('10KL', 'X2')), value('p11', 11, PEAK),
  value('m14', 14, mucus('4', 'X1'))
]);

// the practice charts stay a code regression test only: they are no reading evidence (D109)
const practiceTruthCharts = () => parseTruth(practiceTruth);

describe('score: a draft against the practice charts\' truth', () => {
  const charts = practiceTruthCharts();
  const chart = truthFor(charts, 'some/folder/CHART-01.png')!;
  const filled = chart.rows.flatMap((r) => r.days).filter((d) => d.raw !== '').length;

  it('finds the chart by the document\'s name, and parses the bundled truth', () => {
    expect(charts).toHaveLength(20);
    expect(chart.file).toBe('chart-01.png');
    expect(truthFor(charts, 'other.png')).toBeNull();
  });

  it('gives each box of the truth the rule\'s verdict', () => {
    const s = scoreRun(draft('2W X2'), chart);
    const at = (column: number) => s.cells.find((c) => c.row === 1 && c.column === column)!;
    expect(at(3)).toMatchObject({ truth: 'L 6C X1', read: 'L 6C X1', verdict: 'exact' });
    expect(at(4)).toMatchObject({ truth: '2W X3', read: '2W X2', verdict: 'wrong' });
    // a value to check is scored as any other
    expect(at(5)).toMatchObject({ truth: '2 X2', read: '2 X2', verdict: 'exact' });
    expect(at(6)).toMatchObject({ truth: '8CK X2', read: null, verdict: 'not-read' });
    // a value the Reader replaced is not part of the box
    expect(at(7)).toMatchObject({ read: null, verdict: 'absent' });
    expect(at(11)).toMatchObject({ truth: '10KL X2 P', read: '10KL X2 P', verdict: 'exact' });
    // read on an empty box: outside the truth
    expect(at(14)).toMatchObject({ truth: '', read: '4 X1', verdict: 'outside' });
    expect(s.counts).toEqual({ cells: filled, exact: 3, partly: 0, wrong: 1, notRead: 1, mustAsk: 0, absent: filled - 5, outside: 1, kept: { right: 0, wrong: 0, undecided: filled + 1 } });
  });

  it('scores the codes kept by the decisions', () => {
    const s = scoreRun(draft('2W X2'), chart, [
      { candidateId: 'm4', action: 'correct', correction: mucus('2W', 'X3') },
      { candidateId: 'm11', action: 'confirm' }, { candidateId: 'p11', action: 'confirm' },
      { candidateId: 'b3', action: 'skip' }, { candidateId: 'm3', action: 'skip' }
    ]);
    const at = (column: number) => s.cells.find((c) => c.row === 1 && c.column === column)!;
    expect(at(4)).toMatchObject({ kept: '2W X3', keptVerdict: 'right' });
    expect(at(11)).toMatchObject({ kept: '10KL X2 P', keptVerdict: 'right' });
    expect(at(3)).toMatchObject({ kept: null, keptVerdict: 'wrong' });
    expect(s.counts.kept).toEqual({ right: 2, wrong: 1, undecided: filled + 1 - 3 });
  });

  it('compares two runs: the boxes whose read changed', () => {
    const c = compareScores(scoreRun(draft('2W X2'), chart), scoreRun(draft('2W X3'), chart));
    expect(c.sameTruth).toBe(true);
    expect(c.a.wrong - c.b.wrong).toBe(1);
    expect(c.changed).toEqual([{ page: 1, row: 1, column: 4, truth: '2W X3', a: { read: '2W X2', verdict: 'wrong' }, b: { read: '2W X3', verdict: 'exact' } }]);
  });

  it('tells a score of this rule from an older saved one', () => {
    expect(isScore(scoreRun(draft('2W X3'), chart))).toBe(true);
    expect(isScore({ truthFile: 'chart-01.png', cells: [], counts: { cells: 1, right: 1, wrong: 0, notRead: 0, toCheck: 0, kept: { right: 0, wrong: 0, undecided: 1 } } })).toBe(false);
    expect(isScore(null)).toBe(false);
  });

  it('normalises codes and refuses a file that is not a truth', () => {
    expect(normalizeCode('  10kl   x2  p (Peak) ')).toBe('10KL X2 P');
    expect(() => parseTruth({ charts: [] })).toThrow(TruthFormatError);
    expect(() => parseTruth([{ file: 'a.png', rows: [{ row: 1, days: [{ cycleDay: 1 }] }] }])).toThrow(/cycleDay/);
  });
});

describe('score: the generated test charts\' truth (set v1, D109)', () => {
  const charts = testChartsTruth();
  const chart = truthFor(charts, 'out/creighton-v1/chart-v1-01.jpg')!;

  it('is the bundled default: 20 charts in the H4 form, found by the file name', () => {
    expect(TEST_CHARTS_TRUTH_NAME).toBe('creighton-v1/vectors-truth.json');
    expect(charts).toHaveLength(20);
    expect(chart.rows).toEqual([]);
    expect(chart.cells!.length).toBeGreaterThan(50);
    expect(chart.cells![0]).toMatchObject({ row: 0, column: 1 });
  });

  it('scores row 1 of the truth as row 1 of the read, and shows the truth\'s parts as written', () => {
    const c = parseTruth({ charts: [{ file: 'c.jpg', truth: { cells: [{ row: 0, column: 3, bleeding: ['L'], code: '6C', frequency: 'X1' }, { row: 0, column: 11, code: '10KL', frequency: 'X2', peak: true }, { row: 0, column: 4, code: '2W', frequency: 'X3', mustAsk: ['corrected'] }] } }] })[0];
    const s = scoreRun(draft('2W X2'), c);
    const at = (column: number) => s.cells.find((x) => x.row === 1 && x.column === column)!;
    expect(at(3)).toMatchObject({ truth: 'L 6C X1', read: 'L 6C X1', verdict: 'exact' });
    expect(at(11)).toMatchObject({ truth: '10KL X2 P', verdict: 'exact' });
    expect(at(4)).toMatchObject({ truth: '2W X3', verdict: 'wrong' });
    expect(at(5).verdict).toBe('outside');
  });

  it('refuses a set chart without its cells', () => {
    expect(() => parseTruth({ charts: [{ file: 'c.jpg' }] })).toThrow(TruthFormatError);
    expect(() => parseTruth({ charts: [{ file: 'c.jpg', truth: { cells: [{ column: 1 }] } }] })).toThrow(TruthFormatError);
  });
});
