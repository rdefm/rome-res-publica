// ─── Command Models ──────────────────────────────────────────────────────────
// The consuls take the war command (v2 ticket 44): while Rome is at war with
// Carthage each consul holds one, with a state legion and a war chest, and
// fills its officer posts. It ends with his consular year unless the Senate
// extends it.
//
// No logic here — pure types, per the project's model/data/engine layering.

export type CommandHolderOwner = 'player' | 'rome_rival';

export type OfficerPostKind = 'military-tribune' | 'prefect' | 'legate';

export interface OfficerPost {
  kind: OfficerPostKind;
  /** Character or staff id for a man of the house; otherwise the id of the leader
   *  whose kinsman holds it. */
  personId: string;
  name: string;
  side: 'family' | 'staff' | 'leader';
}

/** A clan leader asking a consul of the house for a post for his kin. */
export interface Petition {
  id: string;
  leaderId: string;
  kind: OfficerPostKind;
}

export interface Command {
  id: string;
  /** Character id when holderOwner === 'player', clan-leader id when
   *  holderOwner === 'rome_rival'. */
  holderId: string;
  holderOwner: CommandHolderOwner;
  grantedSeason: number;   // turnNumber granted (or last extended)
  expiresSeason: number;   // turnNumber the consul's year (or the extension) ends
  /** The Senate extended it: its holder stays on past his year, and the new
   *  consuls still get commands of their own. */
  extended?: boolean;
  battlesWon: number;
  battlesLost: number;
  /** State money — spendable only on state-army muster/upkeep. Never mixes
   *  into GameState.denarii. */
  warChest: number;
  posts: OfficerPost[];
  /** Waiting for an answer. Only a consul of the house receives them. */
  petitions: Petition[];
  /** Men of the house this consul has already turned down. */
  refused: string[];
}
