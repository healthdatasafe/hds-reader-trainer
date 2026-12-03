/**
 * The label study (plan 149, decision 7): a person says whether a picture is a whole, flat, legible chart of the form.
 * A picture is known by the SHA-256 of its bytes: no file name, no text and no picture is kept or exported.
 */

export const LABELLERS = ['A', 'B'] as const;
export type Labeller = typeof LABELLERS[number];

/** Why a picture is not usable */
export const REASONS = ['cut', 'blurred', 'dark', 'covered', 'not-a-chart', 'other'] as const;
export type Reason = typeof REASONS[number];

/** The picture's size as shown (pixels) */
export interface Size { width: number; height: number }
export type Answer = { answer: 'yes' } | { answer: 'no'; reason: Reason };
export type Label = Answer & Partial<Size>;
/** SHA-256 of the picture → its label */
export type Labels = Record<string, Label>;

export const EXPORT_FORMAT = 'hds-chart-labels/1';

export interface LabelExport {
  format: typeof EXPORT_FORMAT;
  question: 'whole-flat-legible';
  labeller: Labeller;
  counts: { pictures: number; labelled: number; yes: number; no: number; reasons: Record<Reason, number> };
  labels: Array<{ sha256: string; answer: 'yes' | 'no'; reason?: Reason } & Partial<Size>>;
}

/** The export of the pictures opened now: codes and counts only */
export function labelExport (labeller: Labeller, pictures: string[], labels: Labels): LabelExport {
  const reasons = Object.fromEntries(REASONS.map((r) => [r, 0])) as Record<Reason, number>;
  const rows: LabelExport['labels'] = [];
  for (const sha256 of [...pictures].sort()) {
    const label = labels[sha256];
    if (label == null) continue;
    if (label.answer === 'no') reasons[label.reason]++;
    rows.push({ sha256, ...label });
  }
  const no = rows.filter((r) => r.answer === 'no').length;
  return {
    format: EXPORT_FORMAT,
    question: 'whole-flat-legible',
    labeller,
    counts: { pictures: pictures.length, labelled: rows.length, yes: rows.length - no, no, reasons },
    labels: rows
  };
}

const storageKey = (labeller: Labeller) => `hds-reader-trainer.labels.${labeller}`;

function labelOf (v: unknown): Label | null {
  const { answer, reason, width, height } = (v ?? {}) as Record<string, unknown>;
  const pixels = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0;
  const size = pixels(width) && pixels(height) ? { width, height } : {};
  if (answer === 'yes') return { answer, ...size };
  if (answer === 'no' && (REASONS as readonly unknown[]).includes(reason)) return { answer, reason: reason as Reason, ...size };
  return null;
}

function labelsOf (entries: Array<[unknown, unknown]>): Labels {
  const out: Labels = {};
  for (const [sha256, v] of entries) {
    const label = labelOf(v);
    if (label != null && typeof sha256 === 'string' && /^[0-9a-f]{64}$/.test(sha256)) out[sha256] = label;
  }
  return out;
}

/** The labels of an export, to carry on from; null when it is not one, or another labeller's */
export function labelsOfExport (json: unknown, labeller: Labeller): Labels | null {
  const e = json as Partial<LabelExport> | null;
  if (e?.format !== EXPORT_FORMAT || e.labeller !== labeller || !Array.isArray(e.labels)) return null;
  return labelsOf(e.labels.map((row) => [row?.sha256, row]));
}

/** This labeller's labels kept in this browser; anything else found there is dropped */
export function loadLabels (labeller: Labeller): Labels {
  try {
    return labelsOf(Object.entries(JSON.parse(window.localStorage.getItem(storageKey(labeller)) ?? '{}') as Record<string, unknown>));
  } catch {
    return {};
  }
}

/** Keeps the labels in this browser; false when it could not (they then last for this tab: export before closing it) */
export function saveLabels (labeller: Labeller, labels: Labels): boolean {
  try {
    window.localStorage.setItem(storageKey(labeller), JSON.stringify(labels));
    return true;
  } catch {
    return false;
  }
}
