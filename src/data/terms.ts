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

export const BILL_TYPE_LABELS: Record<BillType, string> = {
  populist: ALLIANCES.populares,
  optimates: ALLIANCES.optimates,
  constitutional: 'Constitutional',
  emergency: 'Emergency',
  military: 'Military',
  economic: 'Economic',
  neutral: 'Neutral',
  repeal: 'Repeal',
};

export const RESOURCE_LABELS = {
  denarii: MONEY.many,
  fides: 'Fides',
  imperium: 'Imperium',
  lifetimeDignitas: 'Dignitas',
};
