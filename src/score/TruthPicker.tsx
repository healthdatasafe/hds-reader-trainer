import { useId, useRef, useState } from 'react';
import { t } from '@/texts';
import { readText } from '@/download';
import { PRACTICE_TRUTH_NAME, practiceTruthCharts } from '@/run/fixtures';
import { parseTruth, type TruthChart } from './truth';

export interface LoadedTruth { name: string; charts: TruthChart[] }

/** Loads a truth file: the practice charts' (bundled), or one the operator picks in the same format. */
export function TruthPicker ({ truth, onTruth }: { truth: LoadedTruth | null; onTruth: (truth: LoadedTruth | null) => void }) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const onPick = async (file: File | undefined) => {
    if (file == null) return;
    setError(null);
    try {
      onTruth({ name: file.name, charts: parseTruth(JSON.parse(await readText(file))) });
    } catch (e) {
      setError(t('score.truthInvalid', { reason: (e as Error).message }));
    } finally {
      if (inputRef.current != null) inputRef.current.value = '';
    }
  };

  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap items-center gap-2'>
        <button type='button' className='rounded-md border hds-border px-2 py-1 text-xs' onClick={() => { setError(null); onTruth({ name: PRACTICE_TRUTH_NAME, charts: practiceTruthCharts() }); }}>{t('score.truthBundled')}</button>
      </div>
      <label htmlFor={`${id}-file`} className='block text-sm font-medium'>{t('score.truthPick')}</label>
      <input id={`${id}-file`} ref={inputRef} type='file' accept='application/json,.json' className='block w-full text-sm' onChange={(e) => { void onPick(e.target.files?.[0]); }} />
      {error != null && <p role='alert' className='text-sm text-red-700'>{error}</p>}
      {truth != null && <p className='text-sm' data-testid='truth-loaded'>{t('score.truthLoaded', { name: truth.name, n: truth.charts.length })}</p>}
    </div>
  );
}
