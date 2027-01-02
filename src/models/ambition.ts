import type { BillType } from './bill';
import type { OfficeId } from './office';
import type { HouseholdRoleId } from './staff';

export type AmbitionScope = 'family' | 'character';
export type AmbitionStatus = 'active' | 'completed' | 'failed' | 'expired';

export interface AmbitionReward {
  gold?: number;
  lifetimeDignitas?: number;
  fides?: number;
  imperium?: number;
  traitId?: string;         // grants a trait to the target character
  assetId?: string;         // grants an asset (tier 1) for free
  reputationBonus?: { clanId: string; delta: number }[];
  chainAmbitionId?: string; // immediately offers this ambition on completion
}

export interface AmbitionConsequence {
  gold?: number;            // negative = loss
  lifetimeDignitas?: number;
  /** Falls on whoever's ambition it was; nobody's if the pater's or the house's. */
  loyaltyDelta?: number;
  reputationPenalty?: { clanId: string; delta: number }[];
}

export interface AmbitionCondition {
  type:
    | 'hold_office'           // a family member holds officeId
    | 'reach_reputation'      // reputationScore with clanId >= threshold
    | 'own_asset'             // own assetId at tier >= minTier
    | 'accumulate_resource'   // resource pool >= amount at turn end
    | 'win_election'          // family member wins specific magistracy
    | 'survive_turns'         // family survives N more turns (dynasty ambition)
    | 'produce_heir'          // family has a character born this generation
    | 'prosecute_rival'       // successfully prosecute a character from clanId
    | 'patron_tier_reached';  // reach a specific PatronTier
  officeId?: string;
  clanId?: string;
  threshold?: number;
  assetId?: string;
  minTier?: 1 | 2 | 3;
  resource?: 'gold' | 'fides' | 'imperium';
  amount?: number;
  turns?: number;
}

export interface AmbitionDefinition {
  id: string;
  scope: AmbitionScope;
  title: string;
  description: string;
  flavourText: string;
  completionCondition: AmbitionCondition;
  reward: AmbitionReward;
  expiresInTurns?: number;
  consequence?: AmbitionConsequence;
}

export interface ActiveAmbition {
  definitionId: string;
  scope: AmbitionScope;
  assignedCharacterId?: string; // only for character-scope ambitions
  status: AmbitionStatus;
  turnActivated: number;
  turnCompleted?: number;
  turnsRemaining?: number;      // counts down each season if expiresInTurns set
}

// ─── Personal ambitions ──────────────────────────────────────────────────────
// What one relative or clan leader wants for themselves, and what the player
// has found out about it. Apart from the ambitions the player chooses, above.

export type AmbitionKnowledge = 'unknown' | 'hinted' | 'known';

/** As held by a person. */
export interface PersonalAmbition {
  /** An id in data/personalAmbitions.ts. */
  id: string;
  knowledge: AmbitionKnowledge;
  // What has been watched since it began (engine/ambitionMilestoneEngine.ts).
  // Absent until the first season's end it lives through.
  since?: number;
  /** The house as it was at the last season's end. */
  kin?: string[];
  /** Wars and commands seen. */
  wars?: string[];
  commands?: string[];
}

/** One that was fulfilled or put out of reach, until another takes its place. */
export interface LapsedAmbition {
  id: string;
  /** The turn it ended. */
  turn: number;
}

/** Something done to or for a person, which can help or hurt what they want. */
export type AmbitionAct =
  | 'training' | 'office' | 'passed-over' | 'marriage' | 'service' | 'command' | 'embassy' | 'intrigue'
  // Household staff: given one to serve when they had none, moved from one to
  // another, left with nobody, given a present, left unpaid.
  | 'given-charge' | 'moved' | 'charge-taken' | 'gift' | 'unpaid';

/** A state of affairs that completes an ambition, or makes it impossible. */
export type AmbitionMilestone =
  | { type: 'holds-office'; officeId?: OfficeId }
  | { type: 'holds-command'; times?: number }
  | { type: 'law-passed'; billType: BillType }
  | { type: 'war-ended'; won: boolean }
  | { type: 'bound-to-house' }                       // married or allied to the house
  | { type: 'new-man-consul' }                       // one of the house is consul
  | { type: 'house-dignitas'; atLeast: number }
  | { type: 'seasons-held'; seasons: number }        // nothing undid it for so long
  | { type: 'death-in-house' }
  | { type: 'age-over'; age: number }
  | { type: 'charge-holds-office' }                  // the one they serve holds office
  | { type: 'paid-seasons'; seasons: number };       // wages paid so many seasons running

export interface PersonalAmbitionDefinition {
  id: string;
  /** Who can be given it: any relative, only a man of the house, a leader, or
   *  one of the household staff. */
  holder: 'relative' | 'man' | 'leader' | 'staff';
  /** For staff: the only roles that can have it; any role when absent. */
  roles?: HouseholdRoleId[];
  /** Follows "Wants". */
  want: string;
  /** Shown while only hinted. */
  hint: string;
  helps: AmbitionAct[];
  hurts: AmbitionAct[];
  /** Any one of these completes it. */
  completes: AmbitionMilestone[];
  /** Any one of these puts it out of reach. */
  impossible: AmbitionMilestone[];
}
