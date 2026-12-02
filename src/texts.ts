import { localizeText, settings as hdsSettings } from 'hds-lib';

/**
 * The texts the trainer shows, in English and French. Same pattern as hds-forms-js: each text goes through hds-lib's
 * `localizeText`, so the language set with `applyLanguage` (hds-lib's preferred locales) applies to these texts and to
 * every hds-lib / hds-forms-js / hds-reader-ui text alike. `{var}` is replaced by `t`.
 */
export const TEXTS = {
  title: { en: 'HDS Reader trainer', fr: 'HDS Reader trainer' },

  'settings.title': { en: 'Settings', fr: 'Réglages' },
  'settings.endpoint': { en: 'Reader endpoint', fr: 'Adresse du Reader' },
  'settings.endpointHint': { en: 'An https address, or /reader through the dev server proxy.', fr: 'Une adresse https, ou /reader par le proxy du serveur de développement.' },
  'settings.endpointInvalid': { en: 'Enter an https address or a path starting with /.', fr: 'Saisissez une adresse https ou un chemin commençant par /.' },
  'settings.useDemo': { en: 'Demo Reader', fr: 'Reader de démo' },
  'settings.useProxy': { en: 'Dev proxy (/reader)', fr: 'Proxy de dev (/reader)' },
  'settings.appKey': { en: 'App key', fr: 'Clé d’application' },
  'settings.appKeyHint': { en: 'Kept in this tab’s memory only, unless you choose to remember it.', fr: 'Gardée en mémoire dans cet onglet uniquement, sauf si vous choisissez de la mémoriser.' },
  'settings.remember': { en: 'Remember on this device', fr: 'Mémoriser sur cet appareil' },
  'settings.rememberUnavailable': { en: 'The key can be remembered only on a backloop.dev address or on {host}.', fr: 'La clé ne peut être mémorisée que sur une adresse backloop.dev ou sur {host}.' },
  'settings.language': { en: 'Language', fr: 'Langue' },
  'settings.mode': { en: 'Mode', fr: 'Mode' },
  'mode.live': { en: 'Live: reads on the Reader', fr: 'Direct : lectures sur le Reader' },
  'mode.replay': { en: 'Replay: saved reads, nothing sent', fr: 'Rejeu : lectures enregistrées, rien n’est envoyé' },
  'language.en': { en: 'English', fr: 'English' },
  'language.fr': { en: 'Français', fr: 'Français' },

  'intake.title': { en: 'Document', fr: 'Document' },
  'intake.notice': { en: 'Synthetic charts or the anonymised D38 tables only.', fr: 'Uniquement des tableaux synthétiques ou les tableaux anonymisés D38.' },
  'intake.local': { en: 'The file stays in this browser: nothing is uploaded.', fr: 'Le fichier reste dans ce navigateur : rien n’est envoyé.' },
  'intake.pick': { en: 'Choose a file (PNG, JPEG or PDF)', fr: 'Choisir un fichier (PNG, JPEG ou PDF)' },
  'intake.loaded': { en: '{name}, {size}', fr: '{name}, {size}' },
  'intake.rejected': { en: 'Only PNG, JPEG or PDF files.', fr: 'Uniquement des fichiers PNG, JPEG ou PDF.' },
  'intake.unreadable': { en: 'This file could not be read.', fr: 'Ce fichier n’a pas pu être lu.' },
  'intake.clear': { en: 'Remove', fr: 'Retirer' },
  'size.kb': { en: '{n} kB', fr: '{n} ko' },

  'zone.picture': { en: 'Picture', fr: 'Image' },
  'zone.work': { en: 'Work', fr: 'Travail' },
  'zone.chart': { en: 'Digital chart', fr: 'Tableau numérique' },
  'zone.noDocument': { en: 'No document yet.', fr: 'Pas encore de document.' },
  'zone.pdf': { en: 'PDF document: {name}', fr: 'Document PDF : {name}' },
  'zone.workPending': { en: 'The read and its control will appear here.', fr: 'La lecture et son contrôle apparaîtront ici.' },
  'zone.chartPending': { en: 'The chart as read will appear here.', fr: 'Le tableau tel qu’il a été lu apparaîtra ici.' }
} as const;

export type TextKey = keyof typeof TEXTS;

export const LANGUAGES = ['en', 'fr'] as const;
export type Language = typeof LANGUAGES[number];

export function isLanguage (v: unknown): v is Language {
  return typeof v === 'string' && (LANGUAGES as readonly string[]).includes(v);
}

/** A text in the current language, `{var}` replaced */
export function t (key: TextKey, vars: Record<string, string | number> = {}): string {
  let text = localizeText(TEXTS[key]) ?? TEXTS[key].en;
  for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v));
  return text;
}

/** Sets the language for the trainer's texts and for hds-lib's (its preferred locales); also `<html lang>` */
export function applyLanguage (language: Language): void {
  hdsSettings.setPreferredLocales([language]);
  if (typeof document !== 'undefined') document.documentElement.lang = language;
}

/** The browser's language when it is one of ours, else English */
export function browserLanguage (): Language {
  const tag = typeof navigator !== 'undefined' ? navigator.language : '';
  const lang = (tag ?? '').toLowerCase().split('-')[0];
  return isLanguage(lang) ? lang : 'en';
}
