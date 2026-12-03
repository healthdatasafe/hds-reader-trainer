import { useEffect, useMemo, useState } from 'react';
import { cmcConversation, logger } from 'hds-lib';
import type { QuestionView } from 'hds-lib';
import { ChartReview, ReaderQuotaNotice, shownAtOf, suggestedRowDay, useStepChoices, type AnchoredDocumentSource, type ChartSelection, type ChartSelectionInfo, type ConversationActions } from 'hds-forms-js/conversation';
import { InZone, Picture, PictureSync, ProposedRowDays, RowDays, ToneLegend, Workspace, useZoneWidth } from 'hds-reader-ui/curation';
import { ReaderThread, correctionExport, sha256Hex, useDecisions, useReaderRun, useRunQuota, type ReaderClient, type ReaderRun, type RunDocument } from 'hds-reader-ui/session';
import { t, type Language } from '@/texts';
import { downloadJson } from '@/download';
import { useHdsModel, type ModelState } from '@/model';
import { scoreRun, truthFor, type ChartScore, type TruthChart } from '@/score';
import { newRunId, type RunStore } from '@/runs/runStore';
import { ScoreView } from './ScoreView';
import { QuestionList } from './QuestionList';
import { rowOf } from './questions';

/** What a run reads: the client (live or replay), the document, the picture shown, and where it comes from. */
export interface RunSource {
  client: ReaderClient;
  document: RunDocument;
  /** The picture the boxes point into (an object URL of the picked image, or the synthetic picture); null for a PDF */
  pictureUrl: string | null;
  label: string;
  /** `fixture`: a bundled synthetic recording; `local`: a picked document or recording, never committed */
  source: 'fixture' | 'local';
  /** Whether the Reader may be asked its state before a read is started (`isKnownReader`); default: no */
  knownReader?: boolean;
}

/**
 * What `open` is told. `training` is left out: never sent, so off (plan 148). `kinds` too: the engine opens every kind
 * the key may read, and refuses a session without the lab kind (v0.55).
 */
const PROFILE = { subject: 'hds-reader-trainer' };
const READER_NAME = 'HDS Reader';

const localToday = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** A box's name on the picture: the trainer's wording ("Row 1, box 3"), read at each new set of boxes. */
const boxLabel = (row: number, day: number): string => t('control.box', { row, day });

interface Props {
  run: RunSource;
  lang: Language;
  truthCharts: TruthChart[] | null;
  store: RunStore;
  onSaved: () => void;
}

/**
 * The control screen of one run: the picture (boxes and their states), the work zone (the run's state, the rows' first
 * days, the selected day's panel, exports), the digital chart (hds-forms-js `ChartReview`, its selection shared with the
 * picture). Row days are answered through the session; values are decided locally (`sessionActions`). The session is
 * deleted on "End the session" and when the screen goes.
 */
export function ControlScreen ({ run: source, lang, truthCharts, store, onSaved }: Props) {
  const { client, document, pictureUrl, label } = source;
  // the Reader says what it reads now: a PDF always, it alone knows whether one has a text layer
  const isPdf = document.mediaType === 'application/pdf';
  const run = useReaderRun({ client, document, profile: PROFILE, reads: isPdf ? 'pdf' : 'chart' });
  // an endpoint typed by hand gets the key only once a read was started on it
  const { quota } = useRunQuota(source.knownReader === true || run.phase !== 'idle' || run.quota != null ? client : null, run);
  const decisions = useDecisions(run.store);
  const model = useHdsModel();
  const [selected, setSelected] = useState<ChartSelection | null>(null);
  const [focusedRow, setFocusedRow] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [engineVersion, setEngineVersion] = useState<string | null>(null);
  const [view, setView] = useState<'chart' | 'chat'>('chart');
  // her flow choices in the chat view, in memory: a replay reuses the document's id
  const stepChoices = useStepChoices(null);
  const kbVersion = client.recording?.kbVersion ?? (run.view as { kb?: { version?: string } } | null)?.kb?.version ?? null;
  useEffect(() => {
    let live = true;
    if (run.status == null) return;
    client.engineVersion().then((v) => { if (live) setEngineVersion(v); }, logger.warn);
    return () => { live = false; };
  }, [client, run.status]);

  // the truth chart: the one named as the document, else the operator's choice
  const [truthFile, setTruthFile] = useState<string | null>(null);
  const truthChart = useMemo(() => {
    if (truthCharts == null) return null;
    return (truthFile != null ? truthCharts.find((c) => c.file === truthFile) : null) ?? truthFor(truthCharts, label);
  }, [truthCharts, truthFile, label]);
  const score = useMemo<ChartScore | null>(() => (truthChart == null || run.view == null ? null : scoreRun(run.view, truthChart, decisions)), [truthChart, run.view, decisions]);

  const rows = useMemo(() => (run.conversation?.questions ?? [])
    .filter((q) => q.code === cmcConversation.QUESTION_CODES.WHICH_ROW_DATE)
    .sort((a, b) => rowOf(a) - rowOf(b)), [run.conversation]);

  // the row in hand while no box is selected: the one focused, else the first still to date
  const rowInHand = selected != null ? null : focusedRow ?? rows.find((q) => q.state !== 'answered')?.item.id ?? null;
  const working = run.phase === 'working';
  const closed = run.phase === 'closed';

  // the document as the question cards and the digital chart show it
  const sourceOf = (): AnchoredDocumentSource | null => (pictureUrl == null ? null : { url: pictureUrl, kind: document.mediaType === 'application/pdf' ? 'pdf' : 'image' });

  const answerRow = (q: QuestionView, a: Parameters<ConversationActions['answer']>[1]) => {
    if (run.actions == null || run.conversation == null) return;
    setProblem(null);
    run.actions.answer(q.item.id, a, shownAtOf(run.conversation)).then((out) => {
      if (!out.ok) setProblem(refusalText((out as { reason: string }).reason));
    }, (e) => { logger.warn(e); setProblem(t('control.answerFailed', { code: 'failed' })); });
  };

  // the days she saved in one act (R3: each listed with its box), sent top-down; the first refusal stops the rest
  const answerRows = async (answers: Array<{ q: QuestionView; answer: Parameters<ConversationActions['answer']>[1] }>) => {
    if (run.actions == null || run.conversation == null) return;
    setProblem(null);
    const shownAt = shownAtOf(run.conversation);
    for (const { q, answer } of answers) {
      const out = await run.actions.answer(q.item.id, answer, shownAt);
      if (!out.ok) { setProblem(refusalText((out as { reason: string }).reason)); return; }
    }
  };

  const exportCorrections = async () => {
    setSaid(null);
    try {
      const rec = client.recording;
      // the chart's hash: the recording's (the chart file sent), else the bytes in hand
      const from = rec != null && rec.entries.some((e) => e.document != null)
        ? rec
        : { view: run.view, document: { bytes: document.bytes }, engineVersion, kbVersion };
      const out = await correctionExport(from, run.store.all());
      downloadJson(`creighton-corrections-${out.chartIdHash.slice(0, 8)}.json`, out);
    } catch (e) {
      setSaid(t('control.exportFailed', { reason: (e as Error).message }));
    }
  };

  const downloadRecording = () => {
    const rec = client.recording;
    if (rec == null) return;
    const hash = rec.entries.find((e) => e.document != null)?.document?.sha256 ?? 'run';
    downloadJson(`reader-recording-${hash.slice(0, 8)}.json`, rec);
  };

  const save = async () => {
    const rec = client.recording;
    const chartIdHash = rec?.entries.find((e) => e.document != null)?.document?.sha256 ?? await sha256Hex(document.bytes);
    await store.put({
      id: newRunId(),
      savedAt: Date.now(),
      label,
      source: source.source,
      mode: client.mode,
      recording: rec == null ? null : structuredClone(rec),
      decisions: [...run.store.all()],
      score,
      chartIdHash,
      engineVersion: engineVersion ?? rec?.engineVersion ?? null,
      kbVersion
    });
    setSaid(t('control.saved'));
    onSaved();
  };

  const head = (
    <>
      <strong className='text-base'>{label}</strong>
      <span className='text-xs uppercase tracking-wide hds-muted'>{t(`control.mode.${client.mode}`)}</span>
      <span className='text-sm' role='status' data-testid='run-phase' data-phase={run.phase}>{phaseText(run)}</span>
      <span className='text-xs hds-muted'>{t('control.versions', { engine: engineVersion ?? t('control.unknown'), kb: kbVersion ?? t('control.unknown') })}</span>
    </>
  );

  // what asks the Reader to read: its place says why when the Reader would not read it now
  const readButtons = run.phase === 'idle' || run.phase === 'busy' || run.phase === 'error'
    ? (
      <div className='flex flex-wrap gap-2'>
        {run.phase === 'idle' && <button type='button' className={primary} onClick={() => { run.start().catch(logger.warn); }}>{t('control.start')}</button>}
        {(run.phase === 'busy' || run.phase === 'error') && run.sessionId != null && <button type='button' className={primary} onClick={() => { run.retry().catch(logger.warn); }}>{t('control.retry')}</button>}
        {(run.phase === 'busy' || run.phase === 'error') && run.sessionId == null && <button type='button' className={primary} onClick={() => { run.start().catch(logger.warn); }}>{t('control.retry')}</button>}
      </div>
      )
    : null;

  const work = (
    <div className='space-y-3'>
      <PictureSync url={pictureUrl} draft={run.draft} conversation={run.conversation} selected={selected} focusedRow={rowInHand} label={label} boxLabel={boxLabel} page={1} onPick={(s) => { setSelected(s); setFocusedRow(null); }} />
      {isPdf && readButtons}
      <ReaderQuotaNotice quota={quota} what='chart' stillReads={false} locale={lang} className='text-sm font-medium'>{isPdf ? null : readButtons}</ReaderQuotaNotice>
      <div className='flex flex-wrap gap-2'>
        {run.sessionId != null && !closed && <button type='button' className={outline} disabled={working} onClick={() => { run.leave().catch(logger.warn); }}>{t('control.leave')}</button>}
      </div>
      {run.error != null && <p role='alert' className='text-sm text-red-700'>{t('control.phase.error', { code: run.error.status != null ? `${run.error.reason} (${run.error.status})` : run.error.reason })}</p>}
      {problem != null && <p role='alert' className='text-sm text-red-700'>{problem}</p>}

      {rows.length > 0 && run.conversation != null && (
        <section aria-labelledby='rows-title' className='space-y-1'>
          <h3 id='rows-title' className='text-sm font-semibold'>{t('control.rows')}</h3>
          <RowDays
            rows={rows}
            conversation={run.conversation}
            canChange={() => !closed && run.actions != null}
            suggest={(q) => suggestedRowDay(run.conversation!, q, localToday())}
            refuse={(q, day) => {
              const r = cmcConversation.rowDayRefusal(run.conversation!, q.item.id, day, localToday());
              return r === 'after-today' ? t('control.rowRefused.after') : r === 'overlaps-row-above' || r === 'overlaps-row-below' ? t('control.rowRefused.overlap') : null;
            }}
            busy={working || closed || run.actions == null}
            focusedId={rowInHand}
            onFocus={(id) => { setFocusedRow(id); setSelected(null); }}
            onAnswer={answerRow}
            lang={lang}
          />
          <ProposedRowDays
            rows={rows}
            canChange={() => !closed && run.actions != null}
            suggest={(q) => suggestedRowDay(run.conversation!, q, localToday())}
            refused={(q, day) => cmcConversation.rowDayRefusal(run.conversation!, q.item.id, day, localToday()) != null}
            pictureOf={() => (document.mediaType === 'application/pdf' ? null : pictureUrl)}
            busy={working || closed || run.actions == null}
            onSave={(answers) => { answerRows(answers).catch((e) => { logger.warn(e); setProblem(t('control.answerFailed', { code: 'failed' })); }); }}
            lang={lang}
          />
        </section>
      )}

      {run.conversation != null && (
        <QuestionList
          conversation={run.conversation}
          contactName={READER_NAME}
          sourceOf={sourceOf}
          onAnswer={closed || run.actions == null ? null : answerRow}
          busy={working}
          lang={lang}
        />
      )}

      {run.view != null && (
        <div className='space-y-2 border-t hds-border pt-3'>
          <ToneLegend />
          <p className='text-xs hds-muted'>{t('control.decisions', { n: decisions.length })}</p>
          <div className='flex flex-wrap gap-2'>
            <button type='button' className={outline} onClick={() => { exportCorrections().catch(logger.warn); }}>{t('control.exportCorrections')}</button>
            {client.mode === 'live' && client.recording != null && <button type='button' className={outline} onClick={downloadRecording}>{t('control.downloadRecording')}</button>}
            <button type='button' className={outline} onClick={() => { save().catch(logger.warn); }}>{t('control.save')}</button>
          </div>
          <p className='text-xs hds-muted'>{t('control.exportHint')}</p>
          {source.source === 'local' && <p className='text-xs font-medium' role='note'>{t('control.localOnly')}</p>}
          {said != null && <p role='status' className='text-sm'>{said}</p>}
        </div>
      )}
    </div>
  );

  const picture = (
    <Picture fallback={pictureUrl != null ? <img src={pictureUrl} alt={label} className='max-h-full w-full object-contain' /> : <p className='text-sm hds-muted'>{t('zone.pdf', { name: label })}</p>} />
  );

  const tab = (v: 'chart' | 'chat') => (
    <button type='button' role='tab' aria-selected={view === v} className={`rounded-md px-3 py-1 text-sm ${view === v ? 'hds-primary-bg font-medium' : 'border hds-border'}`} onClick={() => setView(v)}>{t(`control.view.${v}`)}</button>
  );
  const documentZone = (
    <div className='space-y-2'>
      <div role='tablist' aria-label={t('control.view.label')} className='flex gap-2'>{tab('chart')}{tab('chat')}</div>
      {view === 'chart'
        ? <ReviewZone run={run} model={model} pictureUrl={pictureUrl} mediaType={document.mediaType} selected={selected} onSelect={(info) => { setSelected(info == null ? null : { cycleId: info.cycleId, day: info.day }); if (info != null) setFocusedRow(null); }} lang={lang} />
        : (
          <div data-testid='chat-view' className='space-y-2'>
            <p className='text-xs hds-muted'>{t('control.chatNote')}</p>
            {model === 'loading' && <p className='text-sm hds-muted'>{t('control.modelLoading')}</p>}
            {model === 'failed' && <p role='alert' className='text-sm text-red-700'>{t('control.modelFailed')}</p>}
            {model !== 'loading' && model !== 'failed' && <ReaderThread run={run} contactName={READER_NAME} title={label} source={sourceOf()} stepChoices={stepChoices} quota={quota} locale={lang} />}
          </div>
          )}
    </div>
  );

  return (
    <div className='space-y-4' data-testid='control-screen'>
      <Workspace head={head} picture={picture} work={work} document={documentZone} />
      <ScoreView score={score} hasDraft={run.view != null} truthCharts={truthCharts} chosen={truthChart?.file ?? null} onChoose={setTruthFile} />
    </div>
  );
}

const primary = 'rounded-md hds-primary-bg px-3 py-1.5 text-sm font-medium disabled:opacity-50';
const outline = 'rounded-md border hds-border px-3 py-1.5 text-sm disabled:opacity-50';

/** Why an answer was not taken; a replay refuses the ones its recording does not hold. */
function refusalText (code: string): string {
  return code === 'not-recorded' ? t('control.notRecorded') : t('control.answerFailed', { code });
}

function phaseText (run: ReaderRun): string {
  switch (run.phase) {
    case 'idle': return t('control.phase.idle');
    case 'working': return t('control.phase.working', { step: t(`control.step.${run.step ?? 'open'}`) });
    case 'done': return t('control.phase.done', { status: run.status ?? '' });
    case 'busy': return t('control.phase.busy');
    case 'on-hold': return t('control.phase.on-hold', { code: run.holdCode ?? '' });
    case 'error': return t('control.phase.error', { code: run.errorCode ?? run.error?.reason ?? 'error' });
    case 'closed': return t('control.phase.closed');
  }
}

/** The digital chart: hds-forms-js `ChartReview`, its day panel placed in the work zone, its selection the host's. */
function ReviewZone ({ run, model, pictureUrl, mediaType, selected, onSelect, lang }: {
  run: ReaderRun;
  model: ModelState;
  pictureUrl: string | null;
  mediaType: string;
  selected: ChartSelection | null;
  onSelect: (info: ChartSelectionInfo | null) => void;
  lang: Language;
}) {
  const width = useZoneWidth('document');
  const columns = width >= 1000 ? 35 : width >= 520 || width === 0 ? 14 : 7;
  if (model === 'loading') return <p className='text-sm hds-muted'>{t('control.modelLoading')}</p>;
  if (model === 'failed') return <p role='alert' className='text-sm text-red-700'>{t('control.modelFailed')}</p>;
  if (run.conversation == null || run.draft == null || run.draft.rows.length === 0) return <p className='text-sm hds-muted'>{run.view == null ? t('zone.chartPending') : t('control.noChart')}</p>;
  return (
    <div data-testid='chart-review'>
      <ChartReview
        conversation={run.conversation}
        actions={run.phase === 'closed' ? null : run.actions}
        today={localToday()}
        sourceOf={() => (pictureUrl == null ? null : { url: pictureUrl, kind: mediaType === 'application/pdf' ? 'pdf' : 'image' })}
        columns={columns}
        lang={lang}
        contactName={READER_NAME}
        status={run.status}
        selected={selected}
        onSelect={onSelect}
        showCrop={false}
        renderDayPanel={(panel) => <InZone zone='work'>{panel}</InZone>}
      />
    </div>
  );
}
