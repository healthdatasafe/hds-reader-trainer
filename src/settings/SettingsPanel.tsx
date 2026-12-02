import { useId, useState } from 'react';
import { LANGUAGES, t, type Language } from '@/texts';
import {
  DEDICATED_HOSTNAME,
  DEFAULT_ENDPOINT,
  DEV_PROXY_ENDPOINT,
  READER_MODES,
  isValidEndpoint,
  normalizeEndpoint,
  type ReaderMode
} from './settingsStore';
import type { TrainerSettingsState } from './useTrainerSettings';

const inputClass = 'w-full rounded-md border hds-border hds-card px-3 py-2 text-sm';
const chipClass = 'rounded-md border hds-border px-2 py-1 text-xs hover:opacity-80';

export function SettingsPanel ({ state }: { state: TrainerSettingsState }) {
  const { settings, updateSettings, appKey, setAppKey, remember, setRemember, canRemember } = state;
  const ids = { endpoint: useId(), key: useId(), remember: useId(), language: useId() };
  // the endpoint as typed; saved once valid
  const [endpointDraft, setEndpointDraft] = useState(settings.endpoint);
  const endpointValid = isValidEndpoint(endpointDraft);

  const setEndpoint = (value: string) => {
    setEndpointDraft(value);
    if (isValidEndpoint(value)) updateSettings({ endpoint: normalizeEndpoint(value) });
  };

  return (
    <section aria-labelledby={`${ids.endpoint}-title`} className='rounded-lg border hds-border hds-card p-4 space-y-4'>
      <h2 id={`${ids.endpoint}-title`} className='text-base font-semibold'>{t('settings.title')}</h2>

      <div className='space-y-1'>
        <label htmlFor={ids.endpoint} className='block text-sm font-medium'>{t('settings.endpoint')}</label>
        <input
          id={ids.endpoint}
          type='text'
          inputMode='url'
          className={inputClass}
          value={endpointDraft}
          onChange={(e) => setEndpoint(e.target.value)}
          aria-invalid={!endpointValid}
          aria-describedby={`${ids.endpoint}-hint`}
          spellCheck={false}
          autoComplete='off'
        />
        <p id={`${ids.endpoint}-hint`} className='text-xs hds-muted'>
          {endpointValid ? t('settings.endpointHint') : t('settings.endpointInvalid')}
        </p>
        <div className='flex flex-wrap gap-2'>
          <button type='button' className={chipClass} onClick={() => setEndpoint(DEFAULT_ENDPOINT)}>{t('settings.useDemo')}</button>
          <button type='button' className={chipClass} onClick={() => setEndpoint(DEV_PROXY_ENDPOINT)}>{t('settings.useProxy')}</button>
        </div>
      </div>

      <div className='space-y-1'>
        <label htmlFor={ids.key} className='block text-sm font-medium'>{t('settings.appKey')}</label>
        <input
          id={ids.key}
          type='password'
          className={inputClass}
          value={appKey}
          onChange={(e) => setAppKey(e.target.value)}
          aria-describedby={`${ids.key}-hint`}
          autoComplete='off'
          spellCheck={false}
        />
        <p id={`${ids.key}-hint`} className='text-xs hds-muted'>{t('settings.appKeyHint')}</p>
        {canRemember
          ? (
            <label htmlFor={ids.remember} className='flex items-center gap-2 text-sm'>
              <input id={ids.remember} type='checkbox' checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              {t('settings.remember')}
            </label>
            )
          : <p className='text-xs hds-muted'>{t('settings.rememberUnavailable', { host: DEDICATED_HOSTNAME })}</p>}
      </div>

      <div className='flex flex-wrap gap-6'>
        <div className='space-y-1'>
          <label htmlFor={ids.language} className='block text-sm font-medium'>{t('settings.language')}</label>
          <select
            id={ids.language}
            className={inputClass}
            value={settings.language}
            onChange={(e) => updateSettings({ language: e.target.value as Language })}
          >
            {LANGUAGES.map((l) => <option key={l} value={l}>{t(`language.${l}`)}</option>)}
          </select>
        </div>

        <fieldset className='space-y-1'>
          <legend className='text-sm font-medium'>{t('settings.mode')}</legend>
          {READER_MODES.map((m: ReaderMode) => (
            <label key={m} className='flex items-center gap-2 text-sm'>
              <input type='radio' name='reader-mode' value={m} checked={settings.mode === m} onChange={() => updateSettings({ mode: m })} />
              {t(`mode.${m}`)}
            </label>
          ))}
        </fieldset>
      </div>
    </section>
  );
}
