import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ReaderUiProvider } from 'hds-reader-ui/curation';
import { createReaderClient } from 'hds-reader-ui/session';
import { t } from '@/texts';
import { SettingsPanel } from '@/settings/SettingsPanel';
import { useTrainerSettings } from '@/settings/useTrainerSettings';
import { isKnownReader, isValidEndpoint } from '@/settings/settingsStore';
import { DocumentIntake } from '@/intake/DocumentIntake';
import { releaseDocument, type IntakeDocument } from '@/intake/intakeDocument';
import { ControlScreen, type RunSource } from '@/run/ControlScreen';
import { RunSetup, type ReplayChoice } from '@/run/RunSetup';
import { PRACTICE_TRUTH_NAME, REPLAY_PLACEHOLDER, SYNTHETIC_PICTURE_URL, fixturePicture, fixtureRecording, practiceTruthCharts } from '@/run/fixtures';
import { TruthPicker, type LoadedTruth } from '@/score/TruthPicker';
import { SavedRuns } from '@/runs/SavedRuns';
import { openRunStore, type RunStore } from '@/runs/runStore';

/** Where a replay's client cuts paths: never reached (the recording answers every request). */
const REPLAY_ENDPOINT = 'https://replay.invalid';

/** The endpoint as an absolute URL: `/reader` (the dev proxy) on this page's origin, so recorded paths start at `/sessions`. */
function absoluteEndpoint (endpoint: string): string {
  const origin = typeof location !== 'undefined' ? location.origin : 'https://localhost.invalid';
  return new URL(endpoint, origin).href.replace(/\/+$/, '');
}

let runCounter = 0;

/** `hostname`: the page's own by default; tests give one to check where the app key may be remembered. `store`: tests give one. */
export function App ({ hostname, store: givenStore }: { hostname?: string; store?: RunStore }) {
  const settingsState = useTrainerSettings(hostname);
  const { settings, appKey } = settingsState;
  const [document, setDocument] = useState<IntakeDocument | null>(null);
  const current = useRef<IntakeDocument | null>(null);
  const [record, setRecord] = useState(true);
  const [replay, setReplay] = useState<ReplayChoice | null>({ kind: 'fixture', name: 'chart-row-date' });
  const [truth, setTruth] = useState<LoadedTruth | null>(() => ({ name: PRACTICE_TRUTH_NAME, charts: practiceTruthCharts() }));
  const [store] = useState<RunStore>(() => givenStore ?? openRunStore());
  const [runsVersion, setRunsVersion] = useState(0);

  const onDocument = useCallback((doc: IntakeDocument | null) => {
    releaseDocument(current.current);
    current.current = doc;
    setDocument(doc);
  }, []);

  useEffect(() => () => releaseDocument(current.current), []);

  const endpointOk = isValidEndpoint(settings.endpoint);
  const liveBlocker = appKey === '' ? t('setup.live.needKey') : document == null ? t('setup.live.needDocument') : !endpointOk ? t('setup.live.needEndpoint') : null;

  // one run per input: a new one (and the old session deleted, on unmount) when the input changes
  const run = useMemo<(RunSource & { key: string }) | null>(() => {
    const picture = document == null ? null : document.mediaType === 'application/pdf' ? null : document.previewUrl;
    if (settings.mode === 'live') {
      if (liveBlocker != null || document == null) return null;
      const client = createReaderClient({ endpoint: absoluteEndpoint(settings.endpoint), appKey, mode: 'live', record });
      return { key: `live-${++runCounter}`, client, document: { bytes: document.bytes, mediaType: document.mediaType }, pictureUrl: picture, label: document.name, source: 'local', knownReader: isKnownReader(settings.endpoint) };
    }
    if (replay == null) return null;
    const recording = replay.kind === 'fixture' ? fixtureRecording(replay.name) : structuredClone(replay.recording);
    const client = createReaderClient({ endpoint: REPLAY_ENDPOINT, mode: 'replay', recording });
    const label = document?.name ?? (replay.kind === 'fixture' ? `${replay.name}.json` : replay.name);
    const source = replay.kind === 'fixture' ? (document == null ? 'fixture' : 'local') : replay.kind === 'saved' ? replay.source : 'local';
    return {
      key: `replay-${++runCounter}`,
      client,
      document: document == null ? REPLAY_PLACEHOLDER : { bytes: document.bytes, mediaType: document.mediaType },
      // a preset comes with its picture (the one its anchors point into); a file or a saved run, with the synthetic one
      pictureUrl: document != null ? picture : replay.kind === 'fixture' ? fixturePicture(replay.name) : SYNTHETIC_PICTURE_URL,
      label,
      source
    };
  }, [settings.mode, settings.endpoint, liveBlocker, document, appKey, record, replay]);

  return (
    <ReaderUiProvider storagePrefix='hds-reader-trainer.'>
      <div className='min-h-screen hds-bg'>
        <header className='flex flex-wrap items-center gap-4 border-b hds-border px-4 py-3'>
          <h1 className='text-lg font-semibold hds-primary-text'>{t('title')}</h1>
          {/* a new tab: leaving this screen ends a live session */}
          <a href='#label' target='_blank' rel='noopener' className='text-sm underline'>{t('label.open')}</a>
        </header>
        <main className='mx-auto max-w-screen-2xl space-y-4 p-4'>
          <div className='grid grid-cols-1 gap-4 md:grid-cols-3'>
            <SettingsPanel state={settingsState} />
            <DocumentIntake document={document} onDocument={onDocument} />
            <div className='space-y-4'>
              <RunSetup
                mode={settings.mode}
                liveBlocker={liveBlocker}
                liveReady={t('setup.live.ready', { endpoint: settings.endpoint })}
                record={record}
                onRecord={setRecord}
                replay={replay}
                onReplay={setReplay}
              />
              <section className='rounded-lg border hds-border hds-card p-4'>
                <TruthPicker truth={truth} onTruth={setTruth} />
              </section>
            </div>
          </div>
          {run != null && (
            <ControlScreen
              key={run.key}
              run={run}
              lang={settings.language}
              truthCharts={truth?.charts ?? null}
              store={store}
              onSaved={() => setRunsVersion((n) => n + 1)}
            />
          )}
          <SavedRuns
            store={store}
            version={runsVersion}
            onReplay={(saved) => {
              if (saved.recording == null) return;
              settingsState.updateSettings({ mode: 'replay' });
              setReplay({ kind: 'saved', name: saved.label, recording: saved.recording, source: saved.source });
            }}
          />
        </main>
      </div>
    </ReaderUiProvider>
  );
}
