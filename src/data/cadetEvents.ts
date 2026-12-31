// ─── Cadet Branch Events ──────────────────────────────────────────────────────
// Phase 3, Chunk P3-D — the rare "meet the cadet" flavour event, and the
// extinction-time continuation offer (cards in data/packages/cadet-*.json). Reuses successionEvents.ts's death-card
// copy for the "still has an heir" case — this file's `resolveDeathNotice` is
// now the SINGLE decision point all three death call sites (turnSequencer.ts
// x2, musterEngine.ts) use, replacing the triple-duplicated
// "noHeir ? evt-succession-no-heir : evt-succession-death" branch P3-C left
// at each site.

import type { RngFn } from '../utils/seededRng';
import type { EventInstance } from '../models/event';
import type { CadetBranch, PendingSuccession } from '../models/character';
import type { GameState } from '../state/gameStore';
import { injectNoticeEvent } from '../engine/eventEngine';
import { generateCadet } from '../engine/inheritanceEngine';
import { buildDeathCardBody, buildNoHeirBody } from './successionEvents';

function buildCadetOfferBody(p: PendingSuccession, cadet: CadetBranch, gensName: string): string {
  return `${p.deceasedName}, ${p.deceasedAge} — ${p.rememberedDetail} — has died, and no one of the direct line ` +
    `remains to take up the name. But the name is not yet extinct: ${cadet.name}, ${cadet.characterization}, ` +
    `is still of the Gens ${gensName}. He could carry it forward — a lesser branch stepping into the light — or the ` +
    `family could let itself end here.`;
}

export interface DeathNoticeResolution {
  notice: EventInstance;
  /** Set only when a dead cadet had to be lazily regenerated for this
   *  offer (D4's documented lifecycle choice) — callers must write this
   *  back onto GameState.cadetBranch. */
  cadetBranch?: CadetBranch;
  /** Set only for a second extinction (cadetBranchUsed already true) — no
   *  offer, straight to the dark ending. TODO(P3-E): consumed by the
   *  epilogue screen once it exists. */
  pendingEpilogue?: 'gens_ends';
}

/** The single decision point for "which notice fires when a paterfamilias
 *  dies" — has-heir (P3-C's normal death card), no-heir-but-cadet-available
 *  (this chunk's continuation offer), or no-heir-and-already-used (the dark
 *  ending, no offer). Used identically by all three death call sites. */
export function resolveDeathNotice(
  p: PendingSuccession,
  cadetBranch: CadetBranch | null,
  cadetBranchUsed: boolean,
  turnNumber: number,
  // Phase 5, Chunk P5-E — feminine/adjectival form (e.g. 'Brutia'), threaded
  // through to buildCadetOfferBody/generateCadet, which both used to
  // hardcode it. All three call sites (turnSequencer.ts x2, musterEngine.ts)
  // have state.gensName in scope.
  gensName: string,
  rng: RngFn,
): DeathNoticeResolution {
  if (p.eligibleHeirIds.length > 0) {
    return {
      notice: injectNoticeEvent('evt-succession-death', turnNumber, p.deceasedId, {
        title: 'A Death in the House', bodyText: buildDeathCardBody(p),
      }),
    };
  }

  if (!cadetBranchUsed) {
    // D4's lifecycle choice: no continuous "keep a living backup" process —
    // lazily regenerate right here if he died of old age first, so the
    // safety net never fails to catch. Written back by the caller.
    const effectiveCadet = (cadetBranch && cadetBranch.alive) ? cadetBranch : generateCadet(gensName, rng);
    return {
      notice: injectNoticeEvent('evt-cadet-succession', turnNumber, p.deceasedId, {
        title: 'The Line Falters', bodyText: buildCadetOfferBody(p, effectiveCadet, gensName),
      }),
      cadetBranch: effectiveCadet,
    };
  }

  return {
    notice: injectNoticeEvent('evt-succession-no-heir', turnNumber, p.deceasedId, {
      title: 'The Line Ends', bodyText: buildNoHeirBody(p, gensName),
    }),
    pendingEpilogue: 'gens_ends',
  };
}
