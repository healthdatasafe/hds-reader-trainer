import { browserLanguage, isLanguage, type Language } from '@/texts';

/**
 * The trainer's settings. The app key is a secret: it is held in memory by default, written to localStorage only when
 * the operator asks to remember it AND the page runs on a host where that is allowed (a backloop.dev dev server, or the
 * trainer's own hostname, whose origin no other app shares). It is never logged and never put in a URL.
 */

export type ReaderMode = 'live' | 'replay';
export const READER_MODES: readonly ReaderMode[] = ['live', 'replay'];

export interface TrainerSettings {
  /** The Reader session API: an https URL, or a same-origin path such as `/reader` (the dev proxy) */
  endpoint: string;
  language: Language;
  mode: ReaderMode;
}

export const DEFAULT_ENDPOINT = 'https://demo-reader-s.datasafe.dev';
export const DEV_PROXY_ENDPOINT = '/reader';
/** The trainer's deployed hostname: its own origin, so a remembered key is shared with no other app */
export const DEDICATED_HOSTNAME = 'demo-reader-trainer.datasafe.dev';

const SETTINGS_STORAGE = 'hds-reader-trainer.settings';
const APP_KEY_STORAGE = 'hds-reader-trainer.appKey';

export function currentHostname (): string {
  return typeof location !== 'undefined' ? location.hostname : '';
}

/** Whether the app key may be remembered on this host */
export function canRememberKey (hostname: string = currentHostname()): boolean {
  const host = hostname.toLowerCase();
  return host.endsWith('.backloop.dev') || host === DEDICATED_HOSTNAME;
}

/** An https URL (no credentials in it), or a same-origin absolute path */
export function isValidEndpoint (value: string): boolean {
  const v = value.trim();
  if (v.startsWith('/')) return !v.startsWith('//');
  try {
    const url = new URL(v);
    return url.protocol === 'https:' && url.username === '' && url.password === '' && url.search === '' && url.hash === '';
  } catch {
    return false;
  }
}

/** The endpoint without its trailing slashes */
export function normalizeEndpoint (value: string): string {
  return value.trim().replace(/\/+$/, '');
}

/** The demo Reader, or this page's own proxy: an endpoint the key may be sent to before a read is started, never one being typed */
export function isKnownReader (endpoint: string): boolean {
  return [DEFAULT_ENDPOINT, DEV_PROXY_ENDPOINT].includes(normalizeEndpoint(endpoint));
}

function storage (): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function defaultSettings (): TrainerSettings {
  return { endpoint: DEFAULT_ENDPOINT, language: browserLanguage(), mode: 'live' };
}

/** The saved settings (never the key), defaults for anything missing or invalid */
export function loadSettings (): TrainerSettings {
  const defaults = defaultSettings();
  try {
    const raw = storage()?.getItem(SETTINGS_STORAGE);
    if (raw == null) return defaults;
    const saved = JSON.parse(raw) as Partial<TrainerSettings>;
    return {
      endpoint: typeof saved.endpoint === 'string' && isValidEndpoint(saved.endpoint) ? saved.endpoint : defaults.endpoint,
      language: isLanguage(saved.language) ? saved.language : defaults.language,
      mode: saved.mode != null && READER_MODES.includes(saved.mode) ? saved.mode : defaults.mode
    };
  } catch {
    return defaults;
  }
}

export function saveSettings (settings: TrainerSettings): void {
  try {
    const { endpoint, language, mode } = settings;
    storage()?.setItem(SETTINGS_STORAGE, JSON.stringify({ endpoint, language, mode }));
  } catch { /* no storage: settings last for this tab */ }
}

/** The remembered key, on an allowed host only; on any other host a stored key is removed */
export function loadRememberedKey (hostname: string = currentHostname()): string | null {
  try {
    const store = storage();
    if (store == null) return null;
    if (!canRememberKey(hostname)) {
      store.removeItem(APP_KEY_STORAGE);
      return null;
    }
    const key = store.getItem(APP_KEY_STORAGE);
    return key != null && key !== '' ? key : null;
  } catch {
    return null;
  }
}

/** Writes the key, on an allowed host only; returns whether it was written */
export function rememberKey (appKey: string, hostname: string = currentHostname()): boolean {
  if (!canRememberKey(hostname) || appKey === '') {
    forgetKey();
    return false;
  }
  try {
    const store = storage();
    if (store == null) return false;
    store.setItem(APP_KEY_STORAGE, appKey);
    return true;
  } catch {
    return false;
  }
}

export function forgetKey (): void {
  try {
    storage()?.removeItem(APP_KEY_STORAGE);
  } catch { /* nothing stored */ }
}
