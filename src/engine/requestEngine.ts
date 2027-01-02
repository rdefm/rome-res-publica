// ─── Requests a relative can refuse (characters ticket 13) ───────────────────
// A relative asked to train, stand for office, serve, take a post, command or
// act in intrigue, go as ambassador or marry into a clan may say no. The chance comes
// from their loyalty stage, their traits and what the request does to their
// ambition. The roll hangs on the run, the person, the request and the season,
// so asking again gets the same answer unless the chance has changed. Pure.

import type { Character, HeldTrait } from '../models/character';
import type { Agreement, Request, RequestType } from '../models/request';
import type { AmbitionAct } from '../models/ambition';
import { BALANCE } from '../data/balance';
import { deriveRng } from '../utils/seededRng';
import { LOYALTY_STAGE_NAMES, loyaltyStage } from './loyaltyEngine';
import { getPersonalAmbition } from './personalAmbitionEngine';
import { getTrait, traitIds, traitsExclude } from './traitEngine';

const requestType = (r: Request): RequestType => (r.kind === 'train' ? `train-${r.skill}` : r.kind);

const AMBITION_ACT: Record<Exclude<Request['kind'], 'move'>, AmbitionAct> = {
  train: 'training', office: 'office', service: 'service', post: 'service',
  command: 'command', intrigue: 'intrigue', embassy: 'embassy', marriage: 'marriage',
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
function ambitionFactor(person: Asked, act: AmbitionAct): Agreement['factors'][number] | null {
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

/** What they share with, and what sets them against, a proposed partner. */
function partnerFactors(person: Asked, partnerTraits: HeldTrait[]): Agreement['factors'] {
  const theirs = partnerTraits.map(t => t.id);
  const { shared, opposed } = BALANCE.requests.partner;
  return traitIds(person).flatMap(id => [
    ...(theirs.includes(id) ? [{ label: `Both ${getTrait(id)!.name}`, bonus: shared }] : []),
    ...theirs.filter(other => traitsExclude(id, other))
      .map(other => ({ label: `${getTrait(id)!.name} against ${getTrait(other)!.name}`, bonus: opposed })),
  ]);
}

/** Who can be asked: a relative or one of the household staff. */
type Asked = Pick<Character, 'id' | 'name' | 'loyalty' | 'traits' | 'personalAmbition'>
  & Partial<Pick<Character, 'isPlayer'>>;

/** Null for the pater, who is never asked, and for a move, or a post asked of
 *  one of the staff, where they are not yet Defiant. */
export function agreementOdds(person: Asked, request: Request): Agreement | null {
  if (person.isPlayer) return null;
  const stage = loyaltyStage(person.loyalty);
  const defiant = stage === 'defiant' || stage === 'estranged';
  const ofStaff = 'wage' in person;
  // A wing is part of an officer's post.
  const ofPost = request.kind === 'post' || request.kind === 'command';
  if ((request.kind === 'move' || (ofPost && ofStaff)) && !defiant) return null;
  const base = BALANCE.requests.baseByStage[stage];
  const type = requestType(request);
  const factors = traitIds(person).flatMap(id => {
    const bonus = BALANCE.requests.traits[id]?.[type];
    return bonus ? [{ label: getTrait(id)!.name, bonus }] : [];
  });
  if (request.kind === 'marriage') factors.push(...partnerFactors(person, request.partnerTraits));
  const ambition = ambitionFactor(person, request.kind === 'move' ? request.act : AMBITION_ACT[request.kind]);
  if (ambition) factors.push(ambition);
  const total = factors.reduce((sum, f) => sum + f.bonus, base);
  // From Defiant down nothing is certain, whatever draws them on.
  const { minChance, maxRefusableChance } = BALANCE.requests;
  const ceiling = defiant ? maxRefusableChance : 100;
  return {
    chance: Math.max(minChance, Math.min(ceiling, total)),
    baseLabel: LOYALTY_STAGE_NAMES[stage],
    base,
    factors,
  };
}

/** The reply if they say no, or null if they agree. */
export function refusalOf(
  run: { rngSeed: number; turnNumber: number }, person: Asked, request: Request,
): string | null {
  const odds = agreementOdds(person, request);
  if (!odds) return null;
  const roll = deriveRng(run.rngSeed, run.turnNumber, `action:request:${person.id}:${rollKey(request)}`)();
  if (roll * 100 < odds.chance) return null;
  return `${person.name} refuses. Nothing has been spent, and the answer stands this season unless the chance changes.`;
}
