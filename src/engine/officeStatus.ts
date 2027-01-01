// ─── Office Status ───────────────────────────────────────────────────────────
// Chunk C4 of cursus-visual-redesign-plan.md — pure lift-and-extract of
// CursusScreen.tsx's OfficeRung isHeld/isCurrent/prereqMet/ageOk/isCampaigning
// computation (Finding 2), reshaped into a single status verdict so
// components/cursus/OfficeCard.tsx and StatusSeal don't each re-derive it.
//
// 'locked' reason scope (design decision, this chunk): broadened beyond the
// plan's literal "min-age or ladder-prerequisite" wording to also cover the
// case where the office is otherwise open but a different family member
// already has an active campaign running — the same full predicate
// OfficeRung's Apply-button already gated on (age && prereq && no-other-
// campaign), so every disabled Apply button now has a matching reason
// instead of a silently-greyed button.

import type { Character } from '../models/character';
import type { Office, OfficeId } from '../models/office';
import { OFFICES } from '../data/offices';
import { candidacyPutOff } from './omenEngine';

export type OfficeStatus = 'served' | 'active' | 'held' | 'eligible' | 'locked';

export interface OfficeStatusResult {
  status: OfficeStatus;
  /** Locked-only — human-phrased first failing gate, e.g. "Requires Quaestor". */
  reason?: string;
}

/** The slice of GameState this needs — kept narrow so tests don't need a
 *  full GameState fixture. */
export interface OfficeStatusGameState {
  heldOffices: OfficeId[];
  campaigning: OfficeId | null;
  campaigningCharacterId: string | null;
  tribuneCandidateId?: string | null;
  omensAnswered?: string[];
}

export function getOfficeStatus(
  character: Character,
  office: Office,
  state: OfficeStatusGameState,
): OfficeStatusResult {
  const isPlayer = character.isPlayer;

  const isCurrent = character.officeId === office.id;
  // His own record too: an heir keeps what he held before he took the house.
  const hasHeld = (id: OfficeId) => (character.heldOffices ?? []).includes(id)
    || (isPlayer && state.heldOffices.includes(id));
  const isHeld = hasHeld(office.id);
  const isCampaigning = state.campaigning === office.id && state.campaigningCharacterId === character.id;

  if (isCurrent) return { status: 'held' };
  if (isCampaigning) return { status: 'active' };
  if (isHeld) return { status: 'served' };
  if (!office.assembly) return { status: 'locked', reason: 'Named by a consul in an emergency' };

  if (character.officeId) return { status: 'locked', reason: 'Already holds an office' };

  const prereqMet = !office.prerequisite || hasHeld(office.prerequisite);
  const noCampaignActive = !state.campaigning;

  if (!prereqMet) {
    const prereqOffice = OFFICES.find(o => o.id === office.prerequisite);
    return { status: 'locked', reason: `Requires ${prereqOffice?.name ?? office.prerequisite}` };
  }
  if (!noCampaignActive) {
    return { status: 'locked', reason: 'Another campaign in progress' };
  }

  // No man stands in both races.
  if (state.tribuneCandidateId === character.id) {
    return { status: 'locked', reason: 'Standing for Tribune' };
  }

  if (candidacyPutOff(state, character.id)) {
    return { status: 'locked', reason: 'Put off by an omen this season' };
  }

  return { status: 'eligible' };
}
