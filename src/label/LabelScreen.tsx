import { useEffect, useId, useRef, useState } from 'react';
import { sha256Hex } from 'hds-reader-ui/session';
import { LANGUAGES, applyLanguage, t, type Language } from '@/texts';
import { downloadJson, readText } from '@/download';
import { mediaTypeOf, readBytes } from '@/intake/intakeDocument';
import { loadSettings, saveSettings } from '@/settings/settingsStore';
import { LABELLERS, REASONS, labelExport, labelsOfExport, loadLabels, saveLabels, type Answer, type Labeller, type Labels, type Size } from './labels';

const btn = 'rounded-md border hds-border px-3 py-2 text-sm disabled:opacity-50';

interface Picture { sha256: string; file: File }

const isPicture = (file: File) => {
  const type = mediaTypeOf(file);
  return type === 'image/png' || type === 'image/jpeg';
};

/**
 * One picture at a time, one answer: "whole, flat, legible chart of this form". The pictures are read from the disk and
 * shown, nothing else: this screen has no request and no store for them. Their names are not shown, and they come in
 * the order of their SHA-256, so neither says where a picture comes from.
 */
export function LabelScreen () {
  const id = useId();
  const [language, setLanguage] = useState<Language>(() => {
    const { language } = loadSettings();
    applyLanguage(language);
    return language;
  });
  const [labeller, setLabeller] = useState<Labeller | null>(null);
  const [labels, setLabels] = useState<Labels>({});
  const [kept, setKept] = useState(true);
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [loading, setLoading] = useState<{ done: number; total: number } | null>(null);
  const [left, setLeft] = useState({ other: 0, unreadable: 0, same: 0 });
  const [index, setIndex] = useState(0);
  // the picture on screen, once it is: only a picture seen is labelled
  const [shown, setShown] = useState<({ sha256: string } & Size) | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const filesRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const onLabeller = (next: Labeller) => {
    const found = loadLabels(next);
    setLabeller(next);
    setLabels(found);
    setKept(true);
    setSaid(null);
    setIndex(Math.max(0, pictures.findIndex((p) => found[p.sha256] == null)));
  };

  const onPick = async (picked: FileList | null) => {
    const files = [...(picked ?? [])];
    if (files.length === 0) return;
    const usable = files.filter(isPicture);
    const bySha = new Map<string, File>();
    let unreadable = 0;
    for (const [n, file] of usable.entries()) {
      setLoading({ done: n, total: usable.length });
      try {
        bySha.set(await sha256Hex(await readBytes(file)), file);
      } catch {
        unreadable++;
      }
    }
    const next = [...bySha].map(([sha256, file]) => ({ sha256, file })).sort((a, b) => a.sha256 < b.sha256 ? -1 : 1);
    setLoading(null);
    setLeft({ other: files.length - usable.length, unreadable, same: usable.length - unreadable - next.length });
    setPictures(next);
    setIndex(Math.max(0, next.findIndex((p) => labels[p.sha256] == null)));
    for (const ref of [filesRef, folderRef]) if (ref.current != null) ref.current.value = '';
  };

  // an export taken up again, here or in another browser; an answer already here stays
  const onImport = async (file: File | undefined) => {
    if (file == null || labeller == null) return;
    const found = await readText(file).then((text) => labelsOfExport(JSON.parse(text), labeller)).catch(() => null);
    if (importRef.current != null) importRef.current.value = '';
    if (found == null) { setSaid(t('label.importFailed', { labeller })); return; }
    const all = { ...found, ...labels };
    setLabels(all);
    setKept(saveLabels(labeller, all));
    setSaid(t('label.imported', { n: Object.keys(found).length }));
    setIndex(Math.max(0, pictures.findIndex((p) => all[p.sha256] == null)));
  };

  const current = pictures[index] ?? null;
  const label = current == null ? undefined : labels[current.sha256];
  const result = labeller == null ? null : labelExport(labeller, pictures.map((p) => p.sha256), labels);

  const seen = current != null && shown?.sha256 === current.sha256 ? shown : null;
  const answer = (next: Answer) => {
    if (labeller == null || current == null || seen == null) return;
    const all = { ...labels, [current.sha256]: { ...next, width: seen.width, height: seen.height } };
    setLabels(all);
    setKept(saveLabels(labeller, all));
    const after = pictures.findIndex((p, n) => n > index && all[p.sha256] == null);
    const any = after >= 0 ? after : pictures.findIndex((p) => all[p.sha256] == null);
    if (any >= 0) setIndex(any);
  };

  return (
    <div className='min-h-screen hds-bg'>
      <header className='flex flex-wrap items-center gap-4 border-b hds-border px-4 py-3'>
        <h1 className='text-lg font-semibold hds-primary-text'>{t('label.title')}</h1>
        <a href='#' className='text-sm underline'>{t('label.back')}</a>
        <label className='ml-auto flex items-center gap-2 text-sm'>
          {t('settings.language')}
          <select
            className='rounded-md border hds-border px-2 py-1'
            value={language}
            onChange={(e) => {
              const next = e.target.value as Language;
              applyLanguage(next);
              saveSettings({ ...loadSettings(), language: next });
              setLanguage(next);
            }}
          >
            {LANGUAGES.map((l) => <option key={l} value={l}>{t(`language.${l}`)}</option>)}
          </select>
        </label>
      </header>
      <main className='mx-auto max-w-screen-2xl space-y-4 p-4'>
        <section className='rounded-lg border hds-border hds-card p-4 space-y-3'>
          <p className='text-sm font-medium' role='note'>{t('label.notice')}</p>
          <fieldset className='flex flex-wrap items-center gap-4 text-sm'>
            <legend className='font-medium'>{t('label.labeller')}</legend>
            {LABELLERS.map((l) => (
              <label key={l} className='flex items-center gap-1'>
                <input type='radio' name={`${id}-labeller`} checked={labeller === l} onChange={() => onLabeller(l)} />{l}
              </label>
            ))}
          </fieldset>
          {labeller != null && (
            <div className='flex flex-wrap gap-4 text-sm'>
              <label>{t('label.pickFiles')} <input ref={filesRef} type='file' multiple accept='image/png,image/jpeg' disabled={loading != null} onChange={(e) => { void onPick(e.target.files); }} /></label>
              <label>{t('label.pickFolder')} <input ref={folderRef} type='file' multiple disabled={loading != null} {...{ webkitdirectory: '' }} onChange={(e) => { void onPick(e.target.files); }} /></label>
              <label>{t('label.import')} <input ref={importRef} type='file' accept='application/json,.json' disabled={loading != null} onChange={(e) => { void onImport(e.target.files?.[0]); }} /></label>
            </div>
          )}
          {loading != null && <p role='status' className='text-sm'>{t('label.loading', loading)}</p>}
          {left.other + left.unreadable + left.same > 0 && <p className='text-sm' data-testid='label-left'>{t('label.left', left)}</p>}
          {said != null && <p role='status' className='text-sm'>{said}</p>}
          {!kept && <p role='alert' className='text-sm text-red-700'>{t('label.notKept')}</p>}
        </section>

        {current != null && result != null && (
          <section className='rounded-lg border hds-border hds-card p-4 space-y-3' aria-label={t('label.picture')}>
            <p className='text-base font-semibold'>{t('label.question')}</p>
            <div className='flex flex-wrap gap-2' role='group' aria-label={t('label.question')}>
              <button type='button' className={`${btn} ${label?.answer === 'yes' ? 'hds-primary-bg' : ''}`} aria-pressed={label?.answer === 'yes'} disabled={seen == null} onClick={() => answer({ answer: 'yes' })}>{t('label.yes')}</button>
              {REASONS.map((reason) => {
                const on = label?.answer === 'no' && label.reason === reason;
                return <button key={reason} type='button' className={`${btn} ${on ? 'hds-primary-bg' : ''}`} aria-pressed={on} disabled={seen == null} onClick={() => answer({ answer: 'no', reason })}>{t('label.no', { reason: t(`label.reason.${reason}`) })}</button>;
              })}
            </div>
            <div className='flex flex-wrap items-center gap-2'>
              <button type='button' className={btn} disabled={index === 0} onClick={() => setIndex(index - 1)}>{t('label.previous')}</button>
              <span className='text-sm' data-testid='label-position'>{t('label.position', { n: index + 1, total: pictures.length, labelled: result.counts.labelled })}</span>
              <button type='button' className={btn} disabled={index >= pictures.length - 1} onClick={() => setIndex(index + 1)}>{t('label.next')}</button>
              <button type='button' className={btn} disabled={result.counts.labelled === 0} onClick={() => downloadJson(`chart-labels-${result.labeller}.json`, result)}>{t('label.export')}</button>
              <span className='text-xs hds-muted'>{t('label.exportHint')}</span>
            </div>
            {result.counts.labelled === result.counts.pictures && <p role='status' className='text-sm font-medium'>{t('label.done')}</p>}
            <LocalPicture key={current.sha256} file={current.file} onShown={(size) => setShown({ sha256: current.sha256, ...size })} />
          </section>
        )}
      </main>
    </div>
  );
}

/** A picture from the disk, fitted to the width; a click shows its own pixels */
function LocalPicture ({ file, onShown }: { file: File; onShown: (size: Size) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  if (failed) return <p role='alert' className='text-sm text-red-700'>{t('label.unshowable')}</p>;
  if (url == null) return null;
  return (
    <div className='overflow-auto rounded border hds-border' style={{ maxHeight: '75vh' }}>
      <button type='button' className={full ? 'block' : 'block w-full'} aria-label={t(full ? 'label.fit' : 'label.full')} title={t(full ? 'label.fit' : 'label.full')} onClick={() => setFull(!full)}>
        <img src={url} alt='' className={full ? 'max-w-none' : 'max-w-full object-contain'} style={full ? undefined : { maxHeight: '74vh' }} onLoad={(e) => onShown({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })} onError={() => setFailed(true)} />
      </button>
    </div>
  );
}
