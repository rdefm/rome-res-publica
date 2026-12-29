// Period names the player reads. Internal identifiers keep the older words
// (`denarii`, `gold`, `optimates`, `populares`): only these labels are shown.
import type { BillType } from '../models/bill';
import type { LeaderBias } from '../models/clan';

/** The money. A later chapter can change it here. */
export const MONEY = {
  one: 'as',
  many: 'asses',
  title: 'Asses',
};

/** The two family alliances, keyed by the bias that marks their members. */
export const ALLIANCES = {
  optimates: 'Old Houses',
  populares: 'Plebeian Houses',
};

export const BIAS_LABELS: Record<LeaderBias, string> = {
  optimates: ALLIANCES.optimates,
  populares: ALLIANCES.populares,
  military: 'Military',
  tradition: 'Tradition',
  commerce: 'Commerce',
};

export function billTypeLabel(type: BillType): string {
  return type === 'optimates' ? ALLIANCES.optimates : type;
}
