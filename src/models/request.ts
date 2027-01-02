// ─── Requests a relative can refuse ──────────────────────────────────────────

import type { CharacterSkills, HeldTrait } from './character';
import type { OfficeId } from './office';
import type { AmbitionAct } from './ambition';
import type { OfficerPostKind } from './command';

export type Request =
  | { kind: 'train'; skill: keyof CharacterSkills }
  | { kind: 'office'; officeId: OfficeId | 'tribune' }
  /** Serving in the ranks, or volunteering as a campaign's officer. */
  | { kind: 'service' }
  | { kind: 'post'; post: OfficerPostKind }
  /** Commanding an army, a campaign or a wing in battle. */
  | { kind: 'command' }
  | { kind: 'embassy' }
  /** Marrying into a clan. The chance moves with the traits shared with, and
   *  opposed to, the proposed partner's. */
  | { kind: 'marriage'; partnerTraits: HeldTrait[] }
  /** Acting as the agent in intrigue. */
  | { kind: 'intrigue' }
  /** Asked of one of the household staff: a change of whom they serve. `act` is
   *  what that change is to their ambition. */
  | { kind: 'move'; act: AmbitionAct };

/** What a trait can make someone keen or unwilling to do. */
export type RequestType = `train-${keyof CharacterSkills}` | Exclude<Request['kind'], 'train'>;

/** The chance of agreement and what it is made of, as event choices show odds. */
export interface Agreement {
  /** Percent, 0–100. */
  chance: number;
  /** The loyalty stage the chance starts from. */
  baseLabel: string;
  base: number;
  factors: { label: string; bonus: number }[];
}
