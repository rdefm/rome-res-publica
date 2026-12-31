// ─── Phase 4, Chunk P4-G — the Claudius arc ───────────────────────────────────
// Static content only (CLAUDE.md layer rule). The two cards are
// data/packages/claudius-price.json; the defiance-trial math lives in
// secretEngine.resolveClaudiusDefiance.

import type { Secret } from '../models/secret';

/** Fixed (not Date.now()-generated) so turnSequencer.ts and gameStore.loadGame
 *  can find this exact Secret by id — the arc cares about THIS Secret
 *  specifically, not "any Secret Claudius holds" (npcGatherTick may still
 *  generate ordinary, unrelated ones against the family over time). */
export const CLAUDIUS_ARC_SECRET_ID = 'secret-claudius-arc';
export const CLAUDIUS_LEADER_ID = 'claudius-pulcher';
export const CLAUDIUS_CLAN_ID = 'claudii';

/**
 * The starting Secret (design point 1 — "exists from game start"). Called
 * once by gameStore's INITIAL_STATE and again by loadGame for any save that
 * predates P4-G (backfilled only if not already present). `discovered: true`
 * from the outset — unlike an ordinary npcGatherTick-generated Secret, the
 * player already knows Claudius holds this over them per the game's own
 * opening framing (evt-tut-04, and the base-game blackmail flag this
 * replaces); there is no "discovery" beat to gate on.
 */
export function buildClaudiusStartingSecret(paterfamiliasId: string, acquiredSeason: number = 1): Secret {
  return {
    id: CLAUDIUS_ARC_SECRET_ID,
    type: 'embezzlement',
    subject: { kind: 'family', characterId: paterfamiliasId },
    holder: CLAUDIUS_LEADER_ID,
    potency: 2,
    status: 'held',
    acquiredSeason,
    discovered: true,
    flavorText: "a certain irregularity in your father's accounts",
  };
}
