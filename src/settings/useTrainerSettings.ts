import { useCallback, useEffect, useState } from 'react';
import { applyLanguage } from '@/texts';
import {
  canRememberKey,
  currentHostname,
  forgetKey,
  loadRememberedKey,
  loadSettings,
  rememberKey,
  saveSettings,
  type TrainerSettings
} from './settingsStore';

export interface TrainerSettingsState {
  settings: TrainerSettings;
  updateSettings: (patch: Partial<TrainerSettings>) => void;
  /** Held in memory; written to storage only with `remember` on an allowed host */
  appKey: string;
  setAppKey: (appKey: string) => void;
  remember: boolean;
  setRemember: (remember: boolean) => void;
  canRemember: boolean;
}

export function useTrainerSettings (hostname: string = currentHostname()): TrainerSettingsState {
  const canRemember = canRememberKey(hostname);
  const [settings, setSettings] = useState<TrainerSettings>(() => {
    const loaded = loadSettings();
    applyLanguage(loaded.language);
    return loaded;
  });
  const [appKey, setAppKey] = useState<string>(() => loadRememberedKey(hostname) ?? '');
  const [remember, setRemember] = useState<boolean>(() => loadRememberedKey(hostname) != null);

  const updateSettings = useCallback((patch: Partial<TrainerSettings>) => {
    if (patch.language != null) applyLanguage(patch.language);
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (remember && canRemember) rememberKey(appKey, hostname);
    else forgetKey();
  }, [appKey, remember, canRemember, hostname]);

  return { settings, updateSettings, appKey, setAppKey, remember: remember && canRemember, setRemember, canRemember };
}
