// ─── Requests a relative can refuse (characters ticket 13) ───────────────────
// A relative asked to train, stand for office, serve, take a post, command or
// act in intrigue, or go as ambassador may say no. The chance comes
// from their loyalty stage, their traits and what the request does to their
// ambition. The roll hangs on the run, the person, the request and the season,
// so asking again gets the same answer unless the chance has changed. Pure.

import type { Character } from '../models/character';
import type { Agreement, Request, RequestType } from '../models/request';
import type { AmbitionAct } from '../models/ambition';
import { BALANCE } from '../data/balance';
import { deriveRng } from '../utils/seededRng';
import { LOYALTY_STAGE_NAMES, loyaltyStage } from './loyaltyEngine';
import { getPersonalAmbition } from './personalAmbitionEngine';
import { getTrait, traitIds } from './traitEngine';

const requestType = (r: Request): RequestType => (r.kind === 'train' ? `train-${r.skill}` : r.kind);

const AMBITION_ACT: Record<Request['kind'], AmbitionAct> = {
  train: 'training', office: 'office', service: 'service', post: 'service',
  command: 'command', intrigue: 'intrigue', embassy: 'embassy',
};

/** What the roll hangs on besides the person and season. Command, intrigue and
 *  embassy get one answer whatever the army, target or city, so none can be
 *  shopped for. */
function rollKey(r: Request): string {
  switch (r.kind) {
    case 'train': return `train:${r.skill}`;
    case 'office': return `office:${r.officeId}`;
    case 'post': return `post:${r.post}`;
    default: return r.kind;
  }
}

/** Names the ambition only once it is known. */
function ambitionFactor(person: Character, act: AmbitionAct): Agreement['factors'][number] | null {
  const held = person.personalAmbition;
  const def = held && getPersonalAmbition(held.id);
  if (!held || !def) return null;
  const helps = def.helps.includes(act);
  if (!helps && !def.hurts.includes(act)) return null;
  const unnamed = helps ? 'Something is drawing them on' : 'Something is holding them back';
  return {
    label: held.knowledge === 'known' ? `Wants ${def.want}` : unnamed,
    bonus: helps ? BALANCE.requests.ambitionHelps : BALANCE.requests.ambitionHurts,
  };
}

/** Null for the pater, who is never asked. */
export function agreementOdds(person: Character, request: Request): Agreement | null {
  if (person.isPlayer) return null;
  const stage = loyaltyStage(person.loyalty);
  const base = BALANCE.requests.baseByStage[stage];
  const type = requestType(request);
  const factors = traitIds(person).flatMap(id => {
    const bonus = BALANCE.requests.traits[id]?.[type];
    return bonus ? [{ label: getTrait(id)!.name, bonus }] : [];
  });
  const ambition = ambitionFactor(person, AMBITION_ACT[request.kind]);
  if (ambition) factors.push(ambition);
  const total = factors.reduce((sum, f) => sum + f.bonus, base);
  // From Defiant down nothing is certain, whatever draws them on.
  const { minChance, maxRefusableChance } = BALANCE.requests;
  const ceiling = stage === 'defiant' || stage === 'estranged' ? maxRefusableChance : 100;
  return {
    chance: Math.max(minChance, Math.min(ceiling, total)),
    baseLabel: LOYALTY_STAGE_NAMES[stage],
    base,
    factors,
  };
}

/** The reply if they say no, or null if they agree. */
export function refusalOf(
  run: { rngSeed: number; turnNumber: number }, person: Character, request: Request,
): string | null {
  const odds = agreementOdds(person, request);
  if (!odds) return null;
  const roll = deriveRng(run.rngSeed, run.turnNumber, `action:request:${person.id}:${rollKey(request)}`)();
  if (roll * 100 < odds.chance) return null;
  return `${person.name} refuses. Nothing has been spent, and the answer stands this season unless the chance changes.`;
}
