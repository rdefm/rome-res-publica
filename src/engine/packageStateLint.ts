// The half of the content lint that deals with case state (v2 ticket 21): that
// everything names a declared variable with a fitting value, and that no state
// a player can reach leaves a card with nothing to choose or no way to an end.

import type { CaseState, CaseValue } from '../models/event';
import type {
  EventPackage, PackageCard, PackageChoice, PackageCondition, StateCondition, StateVar,
} from '../models/eventPackage';
import { applyChanges, isStateCondition, modifiersOf, rollable, startState, stateHolds } from './caseState';

const MAX_STATES = 30000;

const conditionsOf = (c: PackageChoice): PackageCondition[] =>
  [...(c.shownIf ?? []), ...(c.requires ?? []).map(r => r.condition)];

const fits = (v: StateVar, value: CaseValue) =>
  v.type === 'flag' ? typeof value === 'boolean'
    : v.type === 'number' ? typeof value === 'number'
      : v.options.includes(value as string);

/** Undeclared variables, ill-typed values and bad declarations. */
export function lintStateRefs(pkg: EventPackage): string[] {
  const name = pkg.id;
  const problems: string[] = [];
  const vars = new Map((pkg.state ?? []).map(v => [v.name, v]));
  if (vars.size < (pkg.state ?? []).length) problems.push(`${name}: two state variables share a name`);

  for (const v of vars.values()) {
    if (v.type === 'choice' && v.start !== undefined && !v.options.includes(v.start)) {
      problems.push(`${name}: state '${v.name}' starts at '${v.start}', which is not one of its options`);
    }
    if (v.type === 'number' && (v.start < (v.min ?? 0) || v.start > v.max)) {
      problems.push(`${name}: state '${v.name}' starts outside its range`);
    }
  }

  const check = (where: string, cond: StateCondition) => {
    const v = vars.get(cond.name);
    if (!v) problems.push(`${where}: undefined state '${cond.name}'`);
    else if (!fits(v, cond.value)) problems.push(`${where}: state '${v.name}' cannot be '${cond.value}'`);
    else if (v.type !== 'number' && cond.op !== 'eq' && cond.op !== 'ne') {
      problems.push(`${where}: state '${v.name}' is not a number, so it cannot be compared with '${cond.op}'`);
    }
  };

  for (const card of pkg.cards) {
    if (card.meter && vars.get(card.meter.state)?.type !== 'number') {
      problems.push(`${name} › ${card.id} › meter: state '${card.meter.state}' is not a declared number`);
    }
    if (card.meter?.bands.some((b, i, all) => i > 0 && b.from <= all[i - 1].from)) {
      problems.push(`${name} › ${card.id} › meter: bands must rise`);
    }
    for (const variant of card.variants ?? []) {
      variant.when.forEach(cond => check(`${name} › ${card.id} › variant`, cond));
    }
    for (const c of card.choices) {
      const where = `${name} › ${card.id} › ${c.id}`;
      conditionsOf(c).filter(isStateCondition).forEach(cond => check(where, cond));
      for (const m of modifiersOf(c.check)) {
        if (m.type === 'condition' && isStateCondition(m.condition)) check(where, m.condition);
      }
      for (const key of ['success', 'failure'] as const) {
        for (const change of c[key]?.changes ?? []) {
          const v = vars.get(change.name);
          const at = `${where}.${key}`;
          if (!v) problems.push(`${at}: undefined state '${change.name}'`);
          else if ('add' in change) {
            if (v.type !== 'number') problems.push(`${at}: state '${v.name}' is not a number, so it cannot be added to`);
          } else if (!fits(v, change.to)) {
            problems.push(`${at}: state '${v.name}' cannot be '${change.to}'`);
          }
        }
      }
    }
  }
  return problems;
}

/** Whether the case state lets the choice be taken at all. */
const possible = (c: PackageChoice, cs: CaseState) =>
  conditionsOf(c).filter(isStateCondition).every(cond => stateHolds(cond, cs));

/** Whether nothing outside the case state can close it: no price, and no
 *  condition on the game. */
const certain = (c: PackageChoice) => !c.cost && conditionsOf(c).every(isStateCondition);

interface Node {
  card: PackageCard;
  state: CaseState;
  /** For each open choice that is certain, where its outcomes lead; null is an end. */
  exits: Array<Array<string | null>>;
}

function allStarts(pkg: EventPackage): CaseState[] {
  return (pkg.state ?? []).reduce<CaseState[]>((starts, v) => {
    const options = rollable(v);
    return options && starts.length <= MAX_STATES
      ? starts.flatMap(s => options.map(value => ({ ...s, [v.name]: value })))
      : starts;
  }, [startState(pkg)]);
}

const describe = (cs: CaseState) => {
  const parts = Object.entries(cs).map(([k, v]) => `${k} is ${v}`);
  return parts.length ? ` when ${parts.join(', ')}` : '';
};

/** The variables each card, or any card after it, has a condition on. States
 *  that differ only in others play out alike, so are checked once. */
function liveVars(pkg: EventPackage): Map<string, Set<string>> {
  const live = new Map(pkg.cards.map(card => [card.id, new Set(
    card.choices.flatMap(c => conditionsOf(c).filter(isStateCondition).map(cond => cond.name)),
  )]));
  const after = (card: PackageCard) => [
    ...card.choices.flatMap(c => [c.success, c.failure])
      .flatMap(o => [o?.next, o?.followUp?.card, o?.followUp?.fallback]),
    card.id === pkg.caseFile?.card ? pkg.caseFile.hearing : undefined,
  ];
  for (let grew = true; grew;) {
    grew = false;
    for (const card of pkg.cards) {
      const mine = live.get(card.id)!;
      const size = mine.size;
      for (const id of after(card)) live.get(id ?? '')?.forEach(v => mine.add(v));
      grew ||= mine.size > size;
    }
  }
  return live;
}

/** Plays every choice from every truth. Run only on a package whose links and
 *  state names are sound. */
export function lintReachableStates(pkg: EventPackage): string[] {
  const cards = new Map(pkg.cards.map(c => [c.id, c]));
  const nodes = new Map<string, Node>();
  const queue: Node[] = [];

  const live = liveVars(pkg);

  function reach(cardId: string, state: CaseState): string {
    const read = live.get(cardId)!;
    const key = `${cardId} ${JSON.stringify(Object.entries(state).filter(([name]) => read.has(name)))}`;
    if (!nodes.has(key)) {
      const node = { card: cards.get(cardId)!, state, exits: [] };
      nodes.set(key, node);
      queue.push(node);
    }
    return key;
  }

  allStarts(pkg).forEach(s => reach(pkg.start, s));
  for (let i = 0; i < queue.length; i++) {
    if (nodes.size > MAX_STATES) return [`${pkg.id}: too many possible states to check; narrow a number's range`];
    const node = queue[i];
    // The hearing can arrive whatever has been found by then.
    if (node.card.id === pkg.caseFile?.card) reach(pkg.caseFile.hearing, node.state);
    for (const c of node.card.choices.filter(ch => possible(ch, node.state))) {
      const outcomes = c.check && c.failure ? [c.success, c.failure] : [c.success];
      const leads = outcomes.map(out => {
        const after = applyChanges(pkg, node.state, out.changes);
        // A later card starts its own run of choices with the same state.
        for (const id of [out.followUp?.card, out.followUp?.fallback]) if (id) reach(id, after);
        // A lead's report is read, and then the case file is open again.
        if (c.lead) reach(node.card.id, after);
        return out.next ? reach(out.next, after) : null;
      });
      // A lead needs time, so it is never sure to be open.
      if (certain(c) && !c.lead) node.exits.push(leads);
    }
  }

  // A check's roll does not change on retrying, so a choice is a way out only
  // if the event can still end whichever way it goes.
  const ends = new Set<string>();
  for (let grew = true; grew;) {
    grew = false;
    for (const [key, node] of nodes) {
      if (ends.has(key) || !node.exits.some(leads => leads.every(k => k === null || ends.has(k)))) continue;
      ends.add(key);
      grew = true;
    }
  }

  const problems = new Map<string, string>();
  for (const [key, node] of nodes) {
    if (ends.has(key)) continue;
    const id = node.card.id;
    // One line a card, and the empty card before the trap that leads to it.
    if (!node.exits.length) {
      problems.set(id, `${pkg.id} › ${id}: no choice is sure to be open${describe(node.state)}`);
    } else if (!problems.has(id)) {
      problems.set(id, `${pkg.id} › ${id}: no way out${describe(node.state)}`);
    }
  }
  const all = [...problems.values()];
  const empty = all.filter(p => p.includes('no choice is sure'));
  return empty.length ? empty : all;
}
