import { useId, useRef, useState } from 'react';
import { isRecording, type Recording } from 'hds-reader-ui/session';
import { t } from '@/texts';
import { readText } from '@/download';
import { FIXTURE_RECORDINGS, type FixtureRecording } from './fixtures';

/** What a replay plays: a bundled synthetic recording, a picked file, or a saved run. */
export type ReplayChoice =
  | { kind: 'fixture'; name: FixtureRecording }
  | { kind: 'file'; name: string; recording: Recording }
  | { kind: 'saved'; name: string; recording: Recording; source: 'fixture' | 'local' };

interface Props {
  mode: 'live' | 'replay';
  /** live: why no read can start yet (null: ready) */
  liveBlocker: string | null;
  liveReady: string | null;
  record: boolean;
  onRecord: (record: boolean) => void;
  replay: ReplayChoice | null;
  onReplay: (choice: ReplayChoice | null) => void;
}

export function RunSetup ({ mode, liveBlocker, liveReady, record, onRecord, replay, onReplay }: Props) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const onPick = async (file: File | undefined) => {
    if (file == null) return;
    setError(null);
    try {
      const json = JSON.parse(await readText(file));
      if (!isRecording(json)) { setError(t('setup.replay.invalid')); return; }
      onReplay({ kind: 'file', name: file.name, recording: json });
    } catch {
      setError(t('setup.replay.invalid'));
    } finally {
      if (inputRef.current != null) inputRef.current.value = '';
    }
  };

  return (
    <section aria-labelledby={`${id}-title`} className='rounded-lg border hds-border hds-card p-4 space-y-3'>
      <h2 id={`${id}-title`} className='text-base font-semibold'>{t('setup.title')} · {t(`control.mode.${mode}`)}</h2>
      {mode === 'live' && (
        <>
          <label className='flex items-center gap-2 text-sm'>
            <input type='checkbox' checked={record} onChange={(e) => onRecord(e.target.checked)} />
            {t('setup.live.record')}
          </label>
          {liveBlocker != null ? <p className='text-sm hds-muted' data-testid='live-blocker'>{liveBlocker}</p> : <p className='text-sm'>{liveReady}</p>}
        </>
      )}
      {mode === 'replay' && (
        <>
          <div className='space-y-1'>
            <label htmlFor={`${id}-fixture`} className='block text-sm font-medium'>{t('setup.replay.fixture')}</label>
            <select
              id={`${id}-fixture`}
              className='w-full rounded-md border hds-border hds-card px-3 py-2 text-sm'
              value={replay?.kind === 'fixture' ? replay.name : ''}
              onChange={(e) => onReplay(e.target.value === '' ? null : { kind: 'fixture', name: e.target.value as FixtureRecording })}
            >
              <option value=''>—</option>
              {FIXTURE_RECORDINGS.map((n) => <option key={n} value={n}>{t(`fixture.${n}`)}</option>)}
            </select>
          </div>
          <div className='space-y-1'>
            <label htmlFor={`${id}-file`} className='block text-sm font-medium'>{t('setup.replay.pick')}</label>
            <input id={`${id}-file`} ref={inputRef} type='file' accept='application/json,.json' className='block w-full text-sm' onChange={(e) => { void onPick(e.target.files?.[0]); }} />
          </div>
          {error != null && <p role='alert' className='text-sm text-red-700'>{error}</p>}
          {replay != null && replay.kind !== 'fixture' && <p className='text-sm'>{t('setup.replay.picked', { name: replay.name })}</p>}
          {replay == null && <p className='text-sm hds-muted'>{t('setup.replay.none')}</p>}
          <p className='text-xs hds-muted'>{t('setup.replay.picture')}</p>
        </>
      )}
    </section>
  );
}
