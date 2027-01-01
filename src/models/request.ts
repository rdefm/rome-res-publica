// ─── Requests a relative can refuse ──────────────────────────────────────────

import type { CharacterSkills } from './character';
import type { OfficeId } from './office';

export type Request =
  | { kind: 'train'; skill: keyof CharacterSkills }
  | { kind: 'office'; officeId: OfficeId | 'tribune' };

/** What a trait can make someone keen or unwilling to do. */
export type RequestType = `train-${keyof CharacterSkills}` | 'office';

/** The chance of agreement and what it is made of, as event choices show odds. */
export interface Agreement {
  /** Percent, 0–100. */
  chance: number;
  /** The loyalty stage the chance starts from. */
  baseLabel: string;
  base: number;
  factors: { label: string; bonus: number }[];
}
