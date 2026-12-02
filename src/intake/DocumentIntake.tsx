import { useId, useRef, useState } from 'react';
import { t } from '@/texts';
import { ACCEPTED_MEDIA_TYPES, intakeDocument, type IntakeDocument } from './intakeDocument';

interface Props {
  document: IntakeDocument | null;
  onDocument: (doc: IntakeDocument | null) => void;
}

export function DocumentIntake ({ document, onDocument }: Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const onPick = async (file: File | undefined) => {
    if (file == null) return;
    setError(null);
    try {
      const doc = await intakeDocument(file);
      if (doc == null) {
        setError(t('intake.rejected'));
        return;
      }
      onDocument(doc);
    } catch {
      setError(t('intake.unreadable'));
    } finally {
      if (inputRef.current != null) inputRef.current.value = '';
    }
  };

  return (
    <section aria-labelledby={`${inputId}-title`} className='rounded-lg border hds-border hds-card p-4 space-y-3'>
      <h2 id={`${inputId}-title`} className='text-base font-semibold'>{t('intake.title')}</h2>
      <p className='text-sm font-medium' role='note'>{t('intake.notice')}</p>
      <p className='text-xs hds-muted'>{t('intake.local')}</p>
      <label htmlFor={inputId} className='block text-sm font-medium'>{t('intake.pick')}</label>
      <input
        id={inputId}
        ref={inputRef}
        type='file'
        accept={ACCEPTED_MEDIA_TYPES.join(',')}
        className='block w-full text-sm'
        onChange={(e) => { void onPick(e.target.files?.[0]); }}
      />
      {error != null && <p role='alert' className='text-sm text-red-700'>{error}</p>}
      {document != null && (
        <div className='flex items-center justify-between gap-2 text-sm'>
          <span data-testid='intake-loaded'>
            {t('intake.loaded', { name: document.name, size: t('size.kb', { n: Math.max(1, Math.round(document.size / 1024)) }) })}
          </span>
          <button type='button' className='rounded-md border hds-border px-2 py-1 text-xs' onClick={() => onDocument(null)}>
            {t('intake.clear')}
          </button>
        </div>
      )}
      {document?.previewUrl != null && document.mediaType !== 'application/pdf' && (
        <img src={document.previewUrl} alt={document.name} className='max-h-40 rounded border hds-border object-contain' />
      )}
    </section>
  );
}
