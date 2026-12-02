import type { QuestionView } from 'hds-lib';

/**
 * The codes hds-forms-js `QuestionCard` shows and answers (its branches: identity, the date questions, the choice
 * questions). A code not in this list is listed as not supported here, never shown as a card with no way to answer it.
 */
export const CARD_CODES: ReadonlySet<string> = new Set([
  'is-this-yours',
  'which-date', 'which-document-date', 'which-row-date', 'which-column-date', 'which-page-date',
  'which-specimen', 'which-unit', 'which-analyte', 'is-fasting', 'which-document-kind'
]);

/** A row's day: answered in `RowDays`, not as a card. */
export const ROW_CODE = 'which-row-date';

/** The row a `which-row-date` question is about (0 when it names none). */
export function rowOf (q: QuestionView): number {
  const c = q.item.content as { grid?: { row?: number }; context?: { grid?: { row?: number } } };
  return c?.grid?.row ?? c?.context?.grid?.row ?? 0;
}
