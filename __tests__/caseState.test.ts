// Ticket 21 — hubs and case state.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { viewCard, resolveChoice } from '../src/engine/cardRunner';
import { caseStateOf } from '../src/engine/caseState';
import { stepPackage } from '../src/engine/packageStep';
import { dueFollowUps } from '../src/engine/castEngine';
import { lintPackage } from '../src/engine/packageLint';
import type { LintRefs } from '../src/engine/packageLint';
import { gameEffectRefs } from '../src/engine/lintRefs';
import { EVENT_PACKAGES } from '../src/data/packages';
import { makeSeededRng } from '../src/utils/seededRng';
import { deleteStateVar, previewCaseState, renameStateVar, retypeStateVar } from '../tools/event-tool/model';
import { sampleState } from '../tools/event-tool/sample';
import { choose, startPlay } from '../tools/event-tool/play';
import type { EventPackage, PackageCard, PackageChoice } from '../src/models/eventPackage';

const refs: LintRefs = { effects: gameEffectRefs(['pkg-case']), images: new Set(['img']) };

const card = (id: string, choices: PackageChoice[], extra: Partial<PackageCard> = {}): PackageCard =>
  ({ id, title: id, body: 'text', image: 'img', choices, ...extra });
const go = (id: string, extra: Partial<PackageChoice> = {}, next?: string): PackageChoice =>
  ({ id, label: id, success: next ? { next } : {}, ...extra });
const is = (name: string, value: boolean | string) => ({ type: 'state' as const, name, op: 'eq' as const, value });

/** A hub with one lead, and an end that depends on a rolled truth. */
const casePkg = (): EventPackage => ({
  id: 'pkg-case', trigger: 'queued', conditions: [], weight: 0, start: 'hub',
  state: [
    { name: 'truth', type: 'choice', options: ['honest', 'liar'] },
    { name: 'asked', type: 'flag', start: false },
    { name: 'leads', type: 'number', start: 0, max: 2 },
  ],
  cards: [
    card('hub', [
      go('ask', { shownIf: [is('asked', false)], success: { changes: [{ name: 'asked', to: true }, { name: 'leads', add: 1 }], next: 'heard' } }),
      go('accuse', { requires: [{ condition: is('asked', true), reason: 'You have heard nothing.' }] }),
      go('caught', { shownIf: [is('asked', true), is('truth', 'liar')] }),
      go('leave'),
    ], { hub: true }),
    card('heard', [go('back', {}, 'hub')]),
  ],
});

const instance = { defId: 'pkg-case', firedAtTurn: 1, targetCharacterId: 'pc-1' };
const rng = () => makeSeededRng(1);
const ids = (pkg: EventPackage, cs: Record<string, boolean | string | number>) =>
  viewCard(pkg, 'hub', sampleState(), undefined, cs)!.choices.map(c => c.id);

describe('choices and state', () => {
  test('choices are hidden or locked by what has been found', () => {
    const pkg = casePkg();
    expect(ids(pkg, { asked: false, truth: 'liar' })).toEqual(['ask', 'accuse', 'leave']);
    expect(ids(pkg, { asked: true, truth: 'liar' })).toEqual(['accuse', 'caught', 'leave']);
    expect(ids(pkg, { asked: true, truth: 'honest' })).toEqual(['accuse', 'leave']);
    const view = viewCard(pkg, 'hub', sampleState(), undefined, { asked: false })!;
    expect(view.choices[1].locked).toBe('You have heard nothing.');
    expect(resolveChoice(pkg, 'hub', 'caught', sampleState(), rng(), undefined, { asked: false })).toBeNull();
  });

  test('a choice changes state, numbers staying in range, and the hub is returned to', () => {
    const pkg = casePkg();
    const full = { ...instance, caseState: { leads: 2 } };
    const first = stepPackage(pkg, full, 'ask', sampleState(), rng)!.patch.activeEvent!;
    expect(first).toMatchObject({ cardId: 'heard', caseState: { asked: true, leads: 2 } });
    const back = stepPackage(pkg, first, 'back', sampleState(), rng)!.patch.activeEvent!;
    expect(back).toMatchObject({ cardId: 'hub', caseState: { asked: true } });
  });

  test('a later card keeps the state it was scheduled with', () => {
    const pkg = casePkg();
    pkg.cards[0].choices[3].success = { changes: [{ name: 'asked', to: true }], followUp: { card: 'heard', after: 1 } };
    const state = sampleState();
    const { scheduledFollowUps } = stepPackage(pkg, instance, 'leave', state, rng)!.patch;
    const [due] = dueFollowUps({ ...state, scheduledFollowUps: scheduledFollowUps!, turnNumber: 2 }).due;
    expect(due.caseState).toMatchObject({ asked: true });
  });
});

describe('the rolled truth', () => {
  test('differs between runs and is the same for the same run', () => {
    const pkg = casePkg();
    const truths = Array.from({ length: 30 }, (_, seed) => caseStateOf(pkg, instance, seed).truth);
    expect(new Set(truths)).toEqual(new Set(['honest', 'liar']));
    expect(truths).toEqual(truths.map((_, seed) => caseStateOf(pkg, instance, seed).truth));
  });

  test('is written into the event and survives a reload', async () => {
    const pkg = casePkg();
    EVENT_PACKAGES.push(pkg);
    try {
      useGameStore.getState().startGame('standard');
      useGameStore.setState({ rngSeed: 7, pendingEvents: [], activeEvent: instance });
      useGameStore.getState().resolveEvent('ask');
      const saved = useGameStore.getState().activeEvent!.caseState;
      expect(saved).toEqual({ ...caseStateOf(pkg, instance, 7), asked: true, leads: 1 });
      await saveProvider.save(useGameStore.getState());
      expect((await saveProvider.load())!.activeEvent!.caseState).toEqual(saved);
    } finally {
      EVENT_PACKAGES.splice(EVENT_PACKAGES.indexOf(pkg), 1);
    }
  });

  test('the event tool plays it through and reports what changed', () => {
    const pkg = casePkg();
    const made = startPlay(pkg, {}, 3);
    if (typeof made === 'string') throw new Error(made);
    expect(made.log).toContain(`truth is ${made.instance!.caseState!.truth}`);
    const next = choose(pkg, made, 'ask');
    expect(next.instance!.caseState).toMatchObject({ asked: true });
    expect(next.log).toEqual(expect.arrayContaining(['asked is true', 'leads is 1']));
  });
});

describe('lint', () => {
  const lint = (edit: (pkg: EventPackage) => void) => {
    const pkg = casePkg();
    edit(pkg);
    return lintPackage(pkg, refs);
  };

  test('a loop through a hub is allowed', () => {
    expect(lint(() => {})).toEqual([]);
  });

  test('a loop with no hub is not', () => {
    expect(lint(p => { delete p.cards[0].hub; })).toContain('pkg-case › hub: loop back to this card');
  });

  test('a loop beside a hub that avoids it is not', () => {
    expect(lint(p => { p.cards[1].choices.push(go('again', {}, 'heard')); }))
      .toEqual(['pkg-case › heard: loop back to this card']);
  });

  test('a hub needs a way out', () => {
    expect(lint(p => { p.cards[0].choices = [go('round', {}, 'heard')]; p.state = []; }))
      .toEqual(expect.arrayContaining([expect.stringContaining('no way out')]));
  });

  test('a way out that a check can fail for ever is not one', () => {
    expect(lint(p => {
      p.state = [];
      p.cards[0].choices = [go('try', { check: { base: 50, modifiers: [] }, failure: { next: 'heard' } })];
    })).toEqual(expect.arrayContaining([expect.stringContaining('no way out')]));
  });

  test('a reachable state with nothing to choose fails', () => {
    expect(lint(p => { p.cards[0].choices.pop(); p.cards[0].choices.splice(1, 1); }))
      .toEqual(['pkg-case › hub: no choice is sure to be open when truth is honest, asked is true, leads is 1']);
  });

  test('a priced choice is not sure to be open', () => {
    expect(lint(p => { p.state = []; p.cards = [card('hub', [go('pay', { cost: { denarii: 5 } })])]; }))
      .toEqual(['pkg-case › hub: no choice is sure to be open']);
  });

  test.each([
    ['an undeclared condition', (p: EventPackage) => { p.cards[0].choices[3].shownIf = [is('nothing', true)]; },
      "pkg-case › hub › leave: undefined state 'nothing'"],
    ['an undeclared change', (p: EventPackage) => { p.cards[0].choices[3].success.changes = [{ name: 'nothing', to: true }]; },
      "pkg-case › hub › leave.success: undefined state 'nothing'"],
    ['a value the variable cannot hold', (p: EventPackage) => { p.cards[0].choices[3].shownIf = [is('truth', 'mad')]; },
      "pkg-case › hub › leave: state 'truth' cannot be 'mad'"],
    ['adding to a flag', (p: EventPackage) => { p.cards[0].choices[3].success.changes = [{ name: 'asked', add: 1 }]; },
      "pkg-case › hub › leave.success: state 'asked' is not a number, so it cannot be added to"],
  ])('%s fails', (_, edit, problem) => {
    expect(lint(edit)).toEqual([problem]);
  });
});

describe('editing state in the event tool', () => {
  test('renaming and deleting a variable follow it everywhere', () => {
    const pkg = casePkg();
    expect(renameStateVar(pkg, 'asked', 'heardHim')).toBe(true);
    expect(lintPackage(pkg, refs)).toEqual([]);
    deleteStateVar(pkg, 'heardHim');
    expect(JSON.stringify(pkg)).not.toContain('heardHim');
  });

  test('changing a type drops what no longer fits', () => {
    const pkg = casePkg();
    retypeStateVar(pkg, 'leads', 'flag');
    expect(pkg.state!.map(v => v.name)).toEqual(['truth', 'asked', 'leads']);
    expect(lintPackage(pkg, refs)).toEqual([]);
  });

  test('the preview ignores picks that no longer fit and holds numbers in range', () => {
    expect(previewCaseState(casePkg(), { truth: 'gone', asked: true, leads: 9 }))
      .toEqual({ truth: 'honest', asked: true, leads: 2 });
  });
});
