import { t } from '@/texts';
import type { ScoreCounts } from '@/score';

/** A read's counts, in one line. */
export const scoreCountsText = ({ kept: _kept, ...counts }: ScoreCounts): string => t('score.counts', counts);
