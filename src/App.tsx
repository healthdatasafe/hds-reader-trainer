import { useCallback, useEffect, useRef, useState } from 'react';
import { t } from '@/texts';
import { SettingsPanel } from '@/settings/SettingsPanel';
import { useTrainerSettings } from '@/settings/useTrainerSettings';
import { DocumentIntake } from '@/intake/DocumentIntake';
import { releaseDocument, type IntakeDocument } from '@/intake/intakeDocument';
import { ThreeZoneLayout } from '@/layout/ThreeZoneLayout';

/** `hostname`: the page's own by default; tests give one to check where the app key may be remembered */
export function App ({ hostname }: { hostname?: string }) {
  const settingsState = useTrainerSettings(hostname);
  const [document, setDocument] = useState<IntakeDocument | null>(null);
  const current = useRef<IntakeDocument | null>(null);

  const onDocument = useCallback((doc: IntakeDocument | null) => {
    releaseDocument(current.current);
    current.current = doc;
    setDocument(doc);
  }, []);

  useEffect(() => () => releaseDocument(current.current), []);

  return (
    <div className='min-h-screen hds-bg'>
      <header className='border-b hds-border px-4 py-3'>
        <h1 className='text-lg font-semibold hds-primary-text'>{t('title')}</h1>
      </header>
      <main className='mx-auto max-w-screen-2xl space-y-4 p-4'>
        <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
          <SettingsPanel state={settingsState} />
          <DocumentIntake document={document} onDocument={onDocument} />
        </div>
        <ThreeZoneLayout document={document} />
      </main>
    </div>
  );
}
