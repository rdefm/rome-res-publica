// ─── Succession Events ────────────────────────────────────────────────────────
// Phase 3, Chunk P3-C — the paterfamilias's death as scripted theatre rather
// than silent bookkeeping. All weight 0 — every def here fires only via
// direct injection (turnSequencer.ts's natural-death step, musterEngine.ts's
// battle-death write-back, or the trial-execution path), never the random
// pool, matching warEvents.ts's terminal-notice precedent.
//
// Chaining note: the funeral and heir-confirmation choices apply real
// effects (denarii/dignitas/succession) AND advance to the next scene in the
// same choice. This codebase's built-in EventChoice.nextEventId branching
// can't do that — resolveEventChoice (eventEngine.ts) discards effectStr
// entirely whenever any nextEventId variant is set (verified before writing
// this file). So the sequence chains via a new `nextEvent:defId` effect-
// string token (resourceEngine.ts) instead — see that token's own comment.
//
// Choice-visibility note: EventChoice has no per-choice conditional
// visibility in this codebase (only EventDef-level `conditions`). The plan's
// "Name a different heir (guaranteed, only shown if an alternative eligible
// relative exists)" is therefore implemented as an ALWAYS-shown second
// choice that gracefully falls back to the default heir when no alternative
// exists (see the succeedPaterfamilias: token's own comment) — a labelled
// button that occasionally does the same thing as the first, rather than a
// button that sometimes doesn't exist.

import type { EventDef } from '../models/event';
import type { PendingSuccession } from '../models/character';
import type { InheritanceList } from '../engine/inheritanceEngine';
import type { Obligation } from '../models/relationship';

/** The death card's dynamic bodyText — built here (content), passed to
 *  injectNoticeEvent by the caller (turnSequencer.ts / musterEngine.ts). */
export function buildDeathCardBody(p: PendingSuccession): string {
  return `${p.deceasedName}, ${p.deceasedAge} — ${p.rememberedDetail} — has died. The household mourns, ` +
    `but Rome does not pause for grief.`;
}

/** The no-heir notice's dynamic bodyText — see evt-succession-no-heir's
 *  own comment for why this is a distinct dead-end rather than the normal
 *  funeral/heir-confirmation chain. `gensName` — Phase 5, Chunk P5-E — was
 *  hardcoded 'Brutia'. */
export function buildNoHeirBody(p: PendingSuccession, gensName: string): string {
  return `${p.deceasedName}, ${p.deceasedAge} — ${p.rememberedDetail} — has died, and no one remains ` +
    `of the Gens ${gensName} fit to take up the name.`;
}

/** evt-family-death-natural's dynamic bodyText — see that EventDef's own
 *  comment. Deliberately not PendingSuccession-shaped (no succession, no
 *  heir order, no "remembered detail" derived from held office) since a
 *  non-paterfamilias character's own held offices/traits aren't tracked the
 *  same way `detectPaterfamiliasDeath` reads them for the outgoing head of
 *  house. */
export function buildFamilyDeathBody(name: string, age: number): string {
  return `${name}, ${age} — has died. The household mourns, but Rome does not pause for grief.`;
}

/** evt-succession-inheritance's body: what the new master of the house has
 *  taken on (inheritanceEngine.listInheritance gathers it). */
export function buildInheritanceBody(i: InheritanceList): string {
  const lines = [`${i.heirName ?? 'The heir'} takes up what was left.`];
  const addLine = (label: string, items: string[]) => {
    if (items.length > 0) lines.push(`${label}: ${items.join('; ')}.`);
  };
  const favour = (o: Obligation) => `${o.personName} (${o.reason.replace(/\.$/, '')})`;
  const person = (p: { name: string; regard: string }) => `${p.name} (${p.regard.toLowerCase()})`;
  const clan = (name: string) => `the ${name}`;

  lines.push(`The house${i.houseName ? ` (${i.houseName})` : ''}, with its goods and its money.`);
  addLine('Ancestor masks', i.masks);
  addLine('Clients', i.clients);
  addLine('Of these, need winning over (receive them in the morning)', i.waveringClients);
  addLine('Favours owed to the house', i.owedToHouse.map(favour));
  addLine('Favours the house owes', i.houseOwes.map(favour));
  addLine('Friendships', [...i.friendlyClans.map(clan), ...i.friends.map(person)]);
  addLine('Feuds', [...i.hostileClans.map(clan), ...i.foes.map(person)]);

  return lines.join('\n\n');
}

export const SUCCESSION_EVENT_DEFS: EventDef[] = [

  // Follows the heir's confirmation — dynamic bodyText (buildInheritanceBody).
  {
    id: 'evt-succession-inheritance',
    title: 'What Passes to the Heir',
    bodyText: 'The heir takes up what was left.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      { id: 'continue', label: 'Continue', successEffect: '', failureEffect: '' },
    ],
  },

  {
    id: 'evt-succession-death',
    title: 'A Death in the House',
    bodyText: 'The paterfamilias has died.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      {
        id: 'continue',
        label: 'Continue',
        successEffect: 'nextEvent:evt-succession-funeral',
        failureEffect: '',
      },
    ],
  },

  // A NON-paterfamilias family member's natural
  // death (spouse, sibling, child) previously produced nothing but a plain
  // log line (turnSequencer.ts's step 10, `events.push` only) — no notice,
  // no modal, easy to miss entirely in the season-end log feed. Fixed here
  // with a minimal one-choice notice, same shape as
  // evt-succession-death, injected from the same step whenever
  // detectPaterfamiliasDeath's target wasn't the player. No succession, no
  // funeral choice, no chaining — the family simply continues.
  {
    id: 'evt-family-death-natural',
    title: 'A Death in the House',
    bodyText: 'A family member has died.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      { id: 'continue', label: 'Continue', successEffect: '', failureEffect: '' },
    ],
  },

  // Fired by turnSequencer step 10 when strain makes the pater ill.
  {
    id: 'evt-strain-illness',
    title: 'A Fever in the House',
    bodyText: 'You have driven yourself too hard, and now you lie sick. Until it passes, your judgement in any doubtful matter will be the worse for it.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      { id: 'continue', label: 'Continue', successEffect: '', failureEffect: '' },
    ],
  },

  // Injected instead of evt-succession-death when PendingSuccession.
  // eligibleHeirIds is empty — TODO(P3-D): the cadet-branch continuation
  // offer belongs here once that chunk exists. Until then this is a
  // dead-end acknowledgement, same treatment as every other pre-epilogue
  // notice in this codebase (see warEvents.ts's terminal notices) — the
  // family is simply left without an isPlayer character (matches
  // musterEngine.ts's pre-P3-C documented behaviour for this exact case;
  // pendingSuccession is deliberately left set as a marker for P3-D).
  {
    id: 'evt-succession-no-heir',
    title: 'The Line Falters',
    bodyText: 'No heir remains.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      { id: 'continue', label: 'Continue', successEffect: '', failureEffect: '' },
    ],
  },

  {
    id: 'evt-succession-funeral',
    title: 'The Funeral',
    bodyText:
      'The household must decide how to bury its dead. A lavish laudatio funeral, with the eulogy delivered before the ' +
      'assembled Forum, is remembered for a generation — and costs accordingly. Modest rites draw no such attention, ' +
      'and spend nothing the family cannot spare.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      {
        id: 'lavish-funeral',
        label: 'A lavish laudatio funeral',
        // Numbers mirror BALANCE.succession.funeral.lavish — kept in sync by hand.
        successEffect: 'denarii-40|lifetimeDignitas+15|optimatesRel+5|popularesRel+5|nextEvent:evt-succession-heir',
        failureEffect: '',
        successText: 'The household spends what it must. Rome remembers the pyre.',
      },
      {
        id: 'modest-funeral',
        label: 'Modest rites',
        // Mirrors BALANCE.succession.funeral.modest.
        successEffect: 'misfortuneFides-3|nextEvent:evt-succession-heir',
        failureEffect: '',
        successText: 'A quiet burning. Practical. The Forum notices the economy, and thinks less of it.',
      },
    ],
  },

  {
    id: 'evt-succession-heir',
    title: 'The New Master of the House',
    bodyText:
      'By right of age, the eldest eligible child stands ready to take up the household\'s name and its debts alike. ' +
      'The family could instead put forward another — at the cost of the trust such a break in custom always costs.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      {
        id: 'confirm-eldest',
        label: 'Confirm the eldest',
        successEffect: 'succeedPaterfamilias:default',
        failureEffect: '',
        successText: 'The household has a new master. Life in the Domus goes on.',
      },
      {
        id: 'name-other-heir',
        label: 'Name a different heir instead',
        // Falls back to the default heir when no alternative exists — see
        // this file's header comment.
        successEffect: 'succeedPaterfamilias:alt',
        failureEffect: '',
        successText: 'It is not the custom the Forum expected — but the household has a new master, and the choice was the family\'s to make.',
      },
    ],
  },

  // Injected by turnSequencer.ts's regency-ends check — dynamic bodyText,
  // static fallback below matches the pattern already established for
  // evt-war-threshold-notice/evt-succession-death.
  {
    id: 'evt-succession-regency-ends',
    title: 'Come of Age',
    bodyText: 'The heir comes of age.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      { id: 'continue', label: 'Continue', successEffect: '', failureEffect: '' },
    ],
  },

];
