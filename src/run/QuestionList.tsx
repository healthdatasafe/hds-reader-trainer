import { useId } from 'react';
import type { QuestionView, SessionConversation } from 'hds-lib';
import { QuestionCard, type AnchoredDocumentSource, type QuestionAnswer } from 'hds-forms-js/conversation';
import { t, type Language } from '@/texts';
import { CARD_CODES, ROW_CODE, rowOf } from './questions';

interface Props {
  conversation: SessionConversation;
  contactName: string;
  sourceOf: (attachmentId?: string) => AnchoredDocumentSource | null;
  /** null: shown, not answerable (the session ended, or no session) */
  onAnswer: ((q: QuestionView, a: QuestionAnswer) => void) | null;
  busy: boolean;
  lang: Language;
}

/**
 * Every question the session asked, whatever its code: a row's day points at `RowDays` (where it is answered), the other
 * codes hds-forms-js answers are its `QuestionCard`, any other code says it is not supported here yet.
 */
export function QuestionList ({ conversation, contactName, sourceOf, onAnswer, busy, lang }: Props) {
  const id = useId();
  const questions = conversation.questions;
  if (questions.length === 0) return null;
  const about = (q: QuestionView) => {
    const candidateId = (q.item.content as { candidateId?: string }).candidateId;
    return candidateId == null ? null : conversation.proposedValues.find((pv) => pv.candidateId === candidateId) ?? null;
  };
  return (
    <section aria-labelledby={`${id}-title`} className='space-y-2' data-testid='questions'>
      <h3 id={`${id}-title`} className='text-sm font-semibold'>{t('control.questions', { n: questions.length })}</h3>
      <ul className='space-y-2'>
        {questions.map((q) => (
          <li key={q.item.id} data-question-code={q.code} data-question-state={q.state} className='space-y-1'>
            <code className='text-xs hds-muted'>{q.code}</code>
            {q.code === ROW_CODE
              ? <p className='text-sm'>{t('control.question.row', { row: rowOf(q), state: q.state })}</p>
              : CARD_CODES.has(q.code)
                ? <QuestionCard question={q} about={about(q)} contactName={contactName} sourceOf={sourceOf} busy={busy} onAnswer={onAnswer == null ? null : (a) => onAnswer(q, a)} locale={lang} />
                : <p className='text-sm' role='note' data-unsupported=''>{t('control.question.unsupported')}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
