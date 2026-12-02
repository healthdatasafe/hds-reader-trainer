import type { ReactNode } from 'react';
import { t } from '@/texts';
import type { IntakeDocument } from '@/intake/intakeDocument';

/**
 * Placeholder for the control screen: picture | work | digital chart.
 *
 * TODO(plan 148 phase 3): replace with `Workspace` from `hds-reader-ui/curation` (three zones, splitters, layouts and
 * sizes kept under a host-given storage key, 375 px stacking), with `Picture` in the first zone, hds-forms-js
 * `ChartReview` + the day panel in the second and the digital chart in the third.
 */
export function ThreeZoneLayout ({ document }: { document: IntakeDocument | null }) {
  return (
    <div className='grid grid-cols-1 gap-4 lg:grid-cols-3' data-testid='three-zones'>
      <Zone title={t('zone.picture')}>
        <Picture document={document} />
      </Zone>
      <Zone title={t('zone.work')}>
        <p className='text-sm hds-muted'>{t('zone.workPending')}</p>
      </Zone>
      <Zone title={t('zone.chart')}>
        <p className='text-sm hds-muted'>{t('zone.chartPending')}</p>
      </Zone>
    </div>
  );
}

function Zone ({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className='min-h-64 rounded-lg border hds-border hds-card p-4 space-y-2'>
      <h2 className='text-base font-semibold'>{title}</h2>
      {children}
    </section>
  );
}

function Picture ({ document }: { document: IntakeDocument | null }) {
  if (document == null) return <p className='text-sm hds-muted'>{t('zone.noDocument')}</p>;
  if (document.mediaType === 'application/pdf') {
    return document.previewUrl != null
      ? <object data={document.previewUrl} type='application/pdf' className='h-[32rem] w-full' aria-label={document.name}><p className='text-sm'>{t('zone.pdf', { name: document.name })}</p></object>
      : <p className='text-sm'>{t('zone.pdf', { name: document.name })}</p>;
  }
  return document.previewUrl != null
    ? <img src={document.previewUrl} alt={document.name} className='max-h-[32rem] w-full object-contain' />
    : <p className='text-sm'>{document.name}</p>;
}
