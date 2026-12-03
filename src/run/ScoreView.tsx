import { useId, useState } from 'react';
import { t, type TextKey } from '@/texts';
import type { ChartScore, TruthChart } from '@/score';
import { scoreCountsText } from './scoreText';

const verdictKey = (v: string): TextKey => `score.verdict.${v}` as TextKey;
const VERDICT_CLASS: Record<string, string> = {
  exact: 'text-green-800',
  right: 'text-green-800',
  partly: 'text-amber-700',
  wrong: 'text-red-700 font-semibold',
  outside: 'text-red-700 font-semibold',
  'not-read': 'text-amber-800',
  'must-ask': 'text-green-800',
  absent: 'text-amber-800',
  undecided: 'hds-muted'
};

/** The read scored against the truth: counts, then box by box. */
export function ScoreView ({ score, hasDraft, truthCharts, chosen, onChoose }: {
  score: ChartScore | null;
  hasDraft: boolean;
  truthCharts: TruthChart[] | null;
  chosen: string | null;
  onChoose: (file: string | null) => void;
}) {
  const id = useId();
  const [onlyDiff, setOnlyDiff] = useState(true);
  const code = (c: string | null) => (c == null || c === '' ? t('score.empty') : c);
  const cells = score == null ? [] : onlyDiff ? score.cells.filter((c) => c.verdict !== 'exact' || c.keptVerdict === 'wrong') : score.cells;
  return (
    <section aria-labelledby={`${id}-title`} className='rounded-lg border hds-border hds-card p-4 space-y-3' data-testid='score'>
      <h2 id={`${id}-title`} className='text-base font-semibold'>{t('score.title')}</h2>
      {truthCharts == null
        ? <p className='text-sm hds-muted'>{t('score.noTruth')}</p>
        : (
          <div className='space-y-1'>
            <label htmlFor={`${id}-chart`} className='block text-sm font-medium'>{t('score.chart')}</label>
            <select id={`${id}-chart`} className='rounded-md border hds-border hds-card px-2 py-1 text-sm' value={chosen ?? ''} onChange={(e) => onChoose(e.target.value === '' ? null : e.target.value)}>
              <option value=''>{t('score.chooseChart')}</option>
              {truthCharts.map((c) => <option key={c.file} value={c.file}>{c.file}</option>)}
            </select>
          </div>
          )}
      {truthCharts != null && !hasDraft && <p className='text-sm hds-muted'>{t('score.noDraft')}</p>}
      {score != null && (
        <>
          <p className='text-sm' data-testid='score-counts'>{scoreCountsText(score.counts)}</p>
          <p className='text-sm' data-testid='score-kept'>{t('score.keptCounts', { ...score.counts.kept })}</p>
          <label className='flex items-center gap-2 text-sm'>
            <input type='checkbox' checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />
            {t('score.onlyDiff')}
          </label>
          <div className='max-h-96 overflow-auto'>
            <table className='w-full text-left text-sm'>
              <caption className='sr-only'>{t('score.diff')}</caption>
              <thead>
                <tr className='border-b hds-border'>
                  <th scope='col' className='py-1 pr-2'>{t('score.col.box')}</th>
                  <th scope='col' className='py-1 pr-2'>{t('score.col.truth')}</th>
                  <th scope='col' className='py-1 pr-2'>{t('score.col.read')}</th>
                  <th scope='col' className='py-1 pr-2'>{t('score.col.verdict')}</th>
                  <th scope='col' className='py-1 pr-2'>{t('score.col.kept')}</th>
                  <th scope='col' className='py-1'>{t('score.col.keptVerdict')}</th>
                </tr>
              </thead>
              <tbody>
                {cells.map((c) => (
                  <tr key={`${c.page}:${c.row}:${c.column}`} className='border-b hds-border' data-verdict={c.verdict}>
                    <td className='py-1 pr-2'>{t('control.box', { row: c.row, day: c.column })}</td>
                    <td className='py-1 pr-2 font-mono'>{code(c.truth)}</td>
                    <td className='py-1 pr-2 font-mono'>{c.read == null ? '—' : code(c.read)}</td>
                    <td className={`py-1 pr-2 ${VERDICT_CLASS[c.verdict]}`}>{t(verdictKey(c.verdict))}</td>
                    <td className='py-1 pr-2 font-mono'>{c.keptVerdict === 'undecided' ? '—' : code(c.kept)}</td>
                    <td className={`py-1 ${VERDICT_CLASS[c.keptVerdict]}`}>{t(verdictKey(c.keptVerdict))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
