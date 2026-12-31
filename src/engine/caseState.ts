// ─── Case state (v2 ticket 21) ───────────────────────────────────────────────
// The variables a running package event holds: what has been found, and the
// truth rolled for this run. Pure, like the card runner.

import type { CaseState, CaseValue, EventInstance } from '../models/event';
import type {
  CheckModifier, EventPackage, PackageCheck, PackageCondition, StateChange, StateCondition, StateVar,
} from '../models/eventPackage';
import { deriveRng } from '../utils/seededRng';

export const isStateCondition = (c: PackageCondition): c is StateCondition => c.type === 'state';

/** A fixed skill check has none. */
export const modifiersOf = (check: PackageCheck | undefined): CheckModifier[] =>
  (check && 'modifiers' in check ? check.modifiers : []);

/** Everything a variable can be; null for a number. */
export function valuesOf(v: StateVar): CaseValue[] | null {
  if (v.type === 'number') return null;
  return v.type === 'flag' ? [false, true] : v.options;
}

/** The values a variable with no starting value is rolled from. */
export const rollable = (v: StateVar): CaseValue[] | null =>
  (v.type !== 'number' && v.start === undefined ? valuesOf(v) : null);

/** `pick` chooses among the options of each variable that is rolled. */
export function startState(
  pkg: EventPackage, pick: (v: StateVar, options: CaseValue[]) => CaseValue = (_, options) => options[0],
): CaseState {
  return Object.fromEntries((pkg.state ?? []).map(v => {
    const options = rollable(v);
    // Only a flag or choice with no start is rolled.
    return [v.name, options ? pick(v, options) : v.start!];
  }));
}

/** The state of a running event. The roll depends only on the run, the season
 *  the event started and the variable, so it is the same after a reload; the
 *  first choice writes it into the instance. */
export function caseStateOf(pkg: EventPackage, instance: EventInstance, runSeed: number): CaseState {
  const rolled = startState(pkg, (v, options) => {
    const rng = deriveRng(runSeed, instance.firedAtTurn, `action:truth:${pkg.id}:${v.name}`);
    return options[Math.floor(rng() * options.length)];
  });
  return { ...rolled, ...instance.caseState };
}

export function stateHolds(cond: StateCondition, caseState: CaseState): boolean {
  const value = caseState[cond.name];
  switch (cond.op) {
    case 'eq':  return value === cond.value;
    case 'ne':  return value !== cond.value;
    case 'gt':  return Number(value) > Number(cond.value);
    case 'lt':  return Number(value) < Number(cond.value);
    case 'gte': return Number(value) >= Number(cond.value);
    case 'lte': return Number(value) <= Number(cond.value);
  }
}

/** Numbers stay inside their variable's range, so a hub cannot count forever. */
export function applyChanges(pkg: EventPackage, caseState: CaseState, changes: StateChange[] = []): CaseState {
  const next = { ...caseState };
  for (const change of changes) {
    const v = pkg.state?.find(s => s.name === change.name);
    let value = 'add' in change ? Number(next[change.name]) + change.add : change.to;
    if (v?.type === 'number') value = Math.min(v.max, Math.max(v.min ?? 0, Number(value)));
    next[change.name] = value;
  }
  return next;
}
