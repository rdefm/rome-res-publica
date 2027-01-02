// ─── Succession Events ────────────────────────────────────────────────────────
// Phase 3, Chunk P3-C — the paterfamilias's death as scripted theatre. The
// cards are packages in data/packages/ (succession-*.json), raised only by
// code. These build the bodies code words them with.
//
// The scenes chain through the `nextEvent:` effect token.

import type { PendingSuccession } from '../models/character';
import type { InheritanceList } from '../engine/inheritanceEngine';
import type { Obligation } from '../models/relationship';

/** The death card's dynamic bodyText — built here (content), passed to
 *  injectNoticeEvent by the caller (turnSequencer.ts / musterEngine.ts). */
export function buildDeathCardBody(p: PendingSuccession): string {
  return `${p.deceasedName}, ${p.deceasedAge} — ${p.rememberedDetail} — has died. The household mourns, ` +
    `but Rome does not pause for grief.`;
}

/** The no-heir notice's dynamic bodyText — evt-succession-no-heir is a distinct dead-end rather than the normal
 *  funeral/heir-confirmation chain. `gensName` — Phase 5, Chunk P5-E — was
 *  hardcoded 'Brutia'. */
export function buildNoHeirBody(p: PendingSuccession, gensName: string): string {
  return `${p.deceasedName}, ${p.deceasedAge} — ${p.rememberedDetail} — has died, and no one remains ` +
    `of the Gens ${gensName} fit to take up the name.`;
}

/** evt-family-death-natural's dynamic bodyText. Deliberately not PendingSuccession-shaped (no succession, no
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
  addLine(
    'Your household staff stay on, a little less loyal to a new head of the house',
    i.staff.map(s => `${s.name} (${s.role})`),
  );
  for (const s of i.idleStaff) lines.push(`${s.name} has nobody to ${s.infinitive}. Choose someone under Household.`);

  return lines.join('\n\n');
}
