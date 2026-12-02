import { useEffect, useId, useRef, useState } from 'react';
import { logger } from 'hds-lib';
import { t, type TextKey } from '@/texts';
import { downloadJson, readText } from '@/download';
import { compareScores } from '@/score';
import { exportRuns, importRuns, type RunStore, type SavedRun } from './runStore';

const btn = 'rounded-md border hds-border px-2 py-1 text-xs disabled:opacity-50';

/** The runs saved in this browser: replay one, compare two, export or import them as JSON, delete. */
export function SavedRuns ({ store, version, onReplay }: { store: RunStore; version: number; onReplay: (run: SavedRun) => void }) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [runs, setRuns] = useState<SavedRun[]>([]);
  const [reload, setReload] = useState(0);
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    store.list().then((list) => { if (live) setRuns(list); }, logger.warn);
    return () => { live = false; };
  }, [store, version, reload]);

  const onImport = async (file: File | undefined) => {
    if (file == null) return;
    try {
      const imported = importRuns(JSON.parse(await readText(file)));
      for (const r of imported) await store.put(r);
      setSaid(t('runs.imported', { n: imported.length }));
      setReload((n) => n + 1);
    } catch {
      setSaid(t('runs.importFailed'));
    } finally {
      if (inputRef.current != null) inputRef.current.value = '';
    }
  };

  const runA = runs.find((r) => r.id === a) ?? null;
  const runB = runs.find((r) => r.id === b) ?? null;
  const comparison = runA?.score != null && runB?.score != null ? compareScores(runA.score, runB.score) : null;
  const when = (ms: number) => new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' }).format(ms);
  const counts = (r: SavedRun) => r.score == null ? t('runs.noScore') : t('score.counts', { right: r.score.counts.right, wrong: r.score.counts.wrong, notRead: r.score.counts.notRead, toCheck: r.score.counts.toCheck, cells: r.score.counts.cells });

  return (
    <section aria-labelledby={`${id}-title`} className='rounded-lg border hds-border hds-card p-4 space-y-3' data-testid='saved-runs'>
      <h2 id={`${id}-title`} className='text-base font-semibold'>{t('runs.title')}</h2>
      <p className='text-sm font-medium' role='note'>{t('runs.notice')}</p>
      <div className='flex flex-wrap items-center gap-2'>
        <button type='button' className={btn} disabled={runs.length === 0} onClick={() => downloadJson(`reader-trainer-runs-${new Date().toISOString().slice(0, 10)}.json`, exportRuns(runs))}>{t('runs.export')}</button>
        <label htmlFor={`${id}-import`} className='text-sm'>{t('runs.import')}</label>
        <input id={`${id}-import`} ref={inputRef} type='file' accept='application/json,.json' className='text-sm' onChange={(e) => { void onImport(e.target.files?.[0]); }} />
      </div>
      {said != null && <p role='status' className='text-sm'>{said}</p>}
      {runs.length === 0
        ? <p className='text-sm hds-muted'>{t('runs.none')}</p>
        : (
          <ul className='space-y-2'>
            {runs.map((r) => (
              <li key={r.id} className='flex flex-wrap items-center gap-2 border-b hds-border pb-2 text-sm'>
                <span className='font-medium'>{r.label}</span>
                <span className='text-xs hds-muted'>{when(r.savedAt)} · {t(`control.mode.${r.mode}`)} · {t(`runs.source.${r.source}` as TextKey)}{r.score != null ? ` · ${r.score.truthFile}` : ''}</span>
                <span className='w-full text-xs'>{counts(r)}</span>
                <button type='button' className={btn} disabled={r.recording == null} onClick={() => onReplay(r)}>{t('runs.replay')}</button>
                <label className='flex items-center gap-1 text-xs'><input type='radio' name={`${id}-a`} checked={a === r.id} onChange={() => setA(r.id)} />{t('runs.compareA')}</label>
                <label className='flex items-center gap-1 text-xs'><input type='radio' name={`${id}-b`} checked={b === r.id} onChange={() => setB(r.id)} />{t('runs.compareB')}</label>
                <button type='button' className={btn} onClick={() => { store.remove(r.id).then(() => setReload((n) => n + 1), logger.warn); }}>{t('runs.delete')}</button>
              </li>
            ))}
          </ul>
          )}
      {runA != null && runB != null && (
        <div className='space-y-1' data-testid='run-comparison'>
          <h3 className='text-sm font-semibold'>{t('runs.compare')}</h3>
          {comparison == null
            ? <p className='text-sm hds-muted'>{t('runs.compareNeedsScores')}</p>
            : (
              <>
                {!comparison.sameTruth && <p className='text-sm text-amber-800'>{t('runs.otherTruth')}</p>}
                <p className='text-sm'>A: {counts(runA)}</p>
                <p className='text-sm'>B: {counts(runB)}</p>
                {comparison.changed.length === 0
                  ? <p className='text-sm'>{t('runs.unchanged')}</p>
                  : (
                    <details>
                      <summary className='text-sm'>{t('runs.changed', { n: comparison.changed.length })}</summary>
                      <ul className='text-xs font-mono'>
                        {comparison.changed.map((c) => (
                          <li key={`${c.page}:${c.row}:${c.column}`}>
                            {t('control.box', { row: c.row, day: c.column })}: {c.truth || t('score.empty')} · A {c.a == null ? '—' : `${c.a.read ?? '—'} (${t(`score.verdict.${c.a.verdict}` as TextKey)})`} · B {c.b == null ? '—' : `${c.b.read ?? '—'} (${t(`score.verdict.${c.b.verdict}` as TextKey)})`}
                          </li>
                        ))}
                      </ul>
                    </details>
                    )}
              </>
              )}
        </div>
      )}
    </section>
  );
}
