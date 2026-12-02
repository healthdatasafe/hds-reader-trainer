import { useCallback, useEffect, useMemo, useState } from 'react';
import { cmcConversation, logger } from 'hds-lib';
import type { QuestionView, SessionConversation } from 'hds-lib';
import { ChartReview, shownAtOf, suggestedRowDay, type ChartDayRef, type ChartSelection, type ChartSelectionInfo, type ConversationActions, type ConversationChartDraft } from 'hds-forms-js/conversation';
import { InZone, Picture, RowDays, ToneLegend, Workspace, usePictureFocus, useZoneWidth, type PictureBox, type Tone } from 'hds-reader-ui/curation';
import { correctionExport, sha256Hex, useDecisions, useReaderRun, type ReaderClient, type ReaderRun, type RunDocument } from 'hds-reader-ui/session';
import { t, type Language } from '@/texts';
import { downloadJson } from '@/download';
import { useHdsModel, type ModelState } from '@/model';
import { scoreRun, truthFor, type ChartScore, type TruthChart } from '@/score';
import { newRunId, type RunStore } from '@/runs/runStore';
import { ScoreView } from './ScoreView';

/** What a run reads: the client (live or replay), the document, the picture shown, and where it comes from. */
export interface RunSource {
  client: ReaderClient;
  document: RunDocument;
  /** The picture the boxes point into (an object URL of the picked image, or the synthetic picture); null for a PDF */
  pictureUrl: string | null;
  label: string;
  /** `fixture`: a bundled synthetic recording; `local`: a picked document or recording, never committed */
  source: 'fixture' | 'local';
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
const keyOf = (s: ChartSelection): string => `${s.cycleId}:${s.day}`;
const selectionOf = (key: string): ChartSelection => {
  const at = key.lastIndexOf(':');
  return { cycleId: key.slice(0, at), day: Number(key.slice(at + 1)) };
};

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
  const run = useReaderRun({ client, document, profile: PROFILE });
  const decisions = useDecisions(run.store);
  const model = useHdsModel();
  const [selected, setSelected] = useState<ChartSelection | null>(null);
  const [focusedRow, setFocusedRow] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [engineVersion, setEngineVersion] = useState<string | null>(null);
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

  const answerRow = (q: QuestionView, a: Parameters<ConversationActions['answer']>[1]) => {
    if (run.actions == null || run.conversation == null) return;
    setProblem(null);
    run.actions.answer(q.item.id, a, shownAtOf(run.conversation)).then((out) => {
      if (!out.ok) setProblem(t('control.answerFailed', { code: (out as { reason: string }).reason }));
    }, (e) => { logger.warn(e); setProblem(t('control.answerFailed', { code: 'failed' })); });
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

  const work = (
    <div className='space-y-3'>
      <PictureSync url={pictureUrl} draft={run.draft} conversation={run.conversation} selected={selected} focusedRow={rowInHand} label={label} onPick={(key) => { setSelected(selectionOf(key)); setFocusedRow(null); }} />
      <div className='flex flex-wrap gap-2'>
        {run.phase === 'idle' && <button type='button' className={primary} onClick={() => { run.start().catch(logger.warn); }}>{t('control.start')}</button>}
        {(run.phase === 'busy' || run.phase === 'error') && run.sessionId != null && <button type='button' className={primary} onClick={() => { run.retry().catch(logger.warn); }}>{t('control.retry')}</button>}
        {(run.phase === 'busy' || run.phase === 'error') && run.sessionId == null && <button type='button' className={primary} onClick={() => { run.start().catch(logger.warn); }}>{t('control.retry')}</button>}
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
        </section>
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

  const documentZone = (
    <ReviewZone run={run} model={model} pictureUrl={pictureUrl} mediaType={document.mediaType} selected={selected} onSelect={(info) => { setSelected(info == null ? null : { cycleId: info.cycleId, day: info.day }); if (info != null) setFocusedRow(null); }} lang={lang} />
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

const rowOf = (q: QuestionView): number => {
  const c = q.item.content as { grid?: { row?: number }; context?: { grid?: { row?: number } } };
  return c?.grid?.row ?? c?.context?.grid?.row ?? 0;
};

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

/** A box's state, as on Easy Monitor's chart: a problem to settle, a value to check, one read with confidence, done. */
function toneOf (ref: ChartDayRef, dated: boolean, conv: SessionConversation): Tone | null {
  const pvs = new Map(conv.proposedValues.map((pv) => [pv.candidateId, pv]));
  if (ref.candidateIds.length + ref.notReadIds.length === 0) return null;
  if (!dated || ref.notReadIds.some((id) => pvs.get(id)?.state === 'open')) return 'problem';
  const open = ref.candidateIds.map((id) => pvs.get(id)).filter((pv) => pv?.state === 'open');
  if (open.some((pv) => (pv?.item.content as { status?: string }).status !== 'clear')) return 'check';
  return open.length > 0 ? 'sure' : 'done';
}

/** Points the picture zone at the selected box (else the row in hand), every box read clickable. Draws nothing. */
function PictureSync ({ url, draft, conversation, selected, focusedRow, label, onPick }: {
  url: string | null;
  draft: ConversationChartDraft | null;
  conversation: SessionConversation | null;
  selected: ChartSelection | null;
  focusedRow: string | null;
  label: string;
  onPick: (key: string) => void;
}) {
  const boxes = useMemo<PictureBox[]>(() => {
    if (draft == null || conversation == null) return [];
    return [...draft.days].flatMap(([cycleId, byDay]) => {
      const row = draft.rows.find((r) => r.id === cycleId);
      const rowNumber = (row?.ref as { row?: number } | undefined)?.row ?? 0;
      return [...byDay].flatMap(([day, ref]) => {
        const bbox = ref.anchor?.bbox;
        return bbox == null ? [] : [{ key: keyOf({ cycleId, day }), bbox, tone: toneOf(ref, row?.startDate != null, conversation), label: t('control.box', { row: rowNumber, day }) }];
      });
    });
  }, [draft, conversation]);
  const selectedKey = selected == null ? null : keyOf(selected);
  const box = boxes.find((b) => b.key === selectedKey) ?? null;
  const rowQuestion = focusedRow == null ? null : conversation?.questions.find((q) => q.item.id === focusedRow) ?? null;
  const rowAnchor = (rowQuestion?.item.content as { context?: { anchor?: { page?: number; bbox?: [number, number, number, number] } } } | undefined)?.context?.anchor;
  const anchor = box != null ? { page: 1, bbox: box.bbox } : rowAnchor?.bbox != null ? { page: rowAnchor.page ?? 1, bbox: rowAnchor.bbox } : null;
  const focusLabel = box?.label ?? label;
  const pick = useCallback((key: string) => onPick(key), [onPick]);  usePictureFocus(url == null || (boxes.length === 0 && anchor == null)
    ? null
    : { id: `${selectedKey ?? ''}|${focusedRow ?? ''}|${boxes.map((b) => `${b.key}${b.tone ?? ''}`).join('|')}`, url, anchor, label: focusLabel, boxes, selectedKey, onPick: pick });
  return null;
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
