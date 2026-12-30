// A consul names the Dictator (v2 ticket 45).

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import {
  isEmergency, sittingDictator, playerCanName, dictatorCandidates, nameDictator, tickDictatorship, syncDictatorPower,
} from '../src/engine/dictatorEngine';
import { trialsSuspended } from '../src/engine/officeTerms';
import { shouldTriggerTrial, buildTrialState } from '../src/engine/trialEngine';
import { processSeason } from '../src/engine/turnSequencer';
import { generateAgenda } from '../src/engine/agendaEngine';
import { tickNpcCareers, isNpcEligibleForOffice } from '../src/engine/electionEngine';
import { getOfficeStatus } from '../src/engine/officeStatus';
import { useGameStore } from '../src/state/gameStore';
import { OFFICES } from '../src/data/offices';
import { BALANCE } from '../src/data/balance';
import type { Character } from '../src/models/character';
import type { Clan, ClanLeader } from '../src/models/clan';
import type { GameState } from '../src/state/gameStore';

const dictatorOffice = OFFICES.find(o => o.id === 'dictator')!;
const threshold = BALANCE.dictator.emergencyLevel;

const track = (id: string, level: number) => ({ id, level, tier: 0, namedCrisis: null });
const crisis = (war = 0, unrest = 0) => ({
  war: track('war', war), unrest: track('unrest', unrest),
  constitution: track('constitution', 0), economy: track('economy', 0),
}) as unknown as GameState['crisis'];

const man = (overrides: Partial<Character> = {}) => ({
  id: 'pc-1', name: 'Marcus', role: 'paterfamilias', isPlayer: true, age: 50,
  skills: { rhetoric: 5, martial: 5, intrigus: 5 }, heldOffices: ['consul'], officeId: null,
  ...overrides,
}) as unknown as Character;

const leader = (overrides: Partial<ClanLeader> = {}) => ({
  id: 'l', name: 'L', age: 55, relationship: 0, votes: 0, bias: 'optimates', rank: 'patrician',
  skills: { rhetoric: 0, martial: 5, intrigus: 0 },
  heldOffices: ['consul'], currentOffice: null, turnsLeftInOffice: null,
  ...overrides,
}) as unknown as ClanLeader;

const consul = (overrides: Partial<ClanLeader> = {}) =>
  leader({ id: 'consul-a', name: 'A', currentOffice: 'consul', turnsLeftInOffice: 4, heldOffices: [], ...overrides });

const clans = (...leaders: ClanLeader[]) =>
  [{ id: 'c', name: 'Clan', influence: 40, leaders }] as unknown as Clan[];

const state = (overrides: Partial<GameState> = {}) => ({
  turnNumber: 10, seasonIndex: 0, crisis: crisis(threshold + 1), flags: {},
  family: [man()], clans: clans(consul(), leader({ id: 'old', name: 'Old' })),
  commands: [], heldOffices: ['consul'],
  campaigning: null, campaigningCharacterId: null, tribuneHolder: null, tribuneCandidateId: null,
  lifetimeDignitas: 20, pendingEvents: [], dictatorOverstaySeasons: 0,
  ...overrides,
}) as unknown as GameState;

const playerConsul = (overrides: Partial<GameState> = {}) =>
  state({ family: [man({ officeId: 'consul' })], ...overrides });

describe('the dictatorship is not elected', () => {
  test('no assembly counts it', () => {
    expect(dictatorOffice.assembly).toBeNull();
    expect(isNpcEligibleForOffice(leader(), 'dictator')).toBe(false);
  });

  test('NPC careers never reach it', () => {
    const after = tickNpcCareers(
      clans(leader({ heldOffices: ['vigintivirate', 'quaestor', 'aedile', 'praetor', 'consul', 'censor'] })), 3, () => 0,
    );
    expect(after[0].leaders[0].currentOffice).toBeNull();
  });

  test('it cannot be campaigned for', () => {
    expect(getOfficeStatus(man(), dictatorOffice, state()).status).toBe('locked');
    useGameStore.setState(state() as never);
    useGameStore.getState().declareCampaign('dictator');
    useGameStore.getState().declareFamilyCampaign('pc-1', 'dictator');
    expect(useGameStore.getState().campaigning).toBeNull();
  });

  test('a campaign for it left over in a save is dropped on load', () => {
    useGameStore.getState().loadGame({
      ...useGameStore.getState(), campaigning: 'dictator', campaigningCharacterId: 'pc-1',
    });
    expect(useGameStore.getState().campaigning).toBeNull();
  });
});

describe('the emergency', () => {
  test('is any crisis track above the line', () => {
    expect(isEmergency(crisis(threshold))).toBe(false);
    expect(isEmergency(crisis(0, threshold + 1))).toBe(true);
  });

  test('without one, nobody is named', () => {
    const calm = playerConsul({ crisis: crisis() });
    expect(playerCanName(calm)).toBe(false);
    expect(nameDictator(calm, 'old')).toBeNull();
    expect(sittingDictator(tickDictatorship(state({ crisis: crisis() })).state)).toBeNull();
  });
});

describe('who can be named', () => {
  test('only former consuls who hold nothing else', () => {
    const list = dictatorCandidates(state({
      family: [man(), man({ id: 'son', role: 'son', isPlayer: false, heldOffices: [] })],
      clans: clans(
        consul(), leader({ id: 'old' }), leader({ id: 'green', heldOffices: ['praetor'] }),
        leader({ id: 'busy', currentOffice: 'censor' }), leader({ id: 'gone', proscribed: true }),
      ),
    }));
    expect(list.map(c => c.id).sort()).toEqual(['old', 'pc-1']);
  });

  test('a man of the house already in office is passed over; the others are not', () => {
    const list = dictatorCandidates(state({
      family: [man({ officeId: 'censor' }), man({ id: 'brother', role: 'brother', isPlayer: false })],
    }));
    expect(list.map(c => c.id).sort()).toEqual(['brother', 'old']);
  });

  test('merit ranks them, and the naming consul\'s regard tilts it', () => {
    const s = state();
    expect(dictatorCandidates(s).map(c => c.id)).toEqual(['old', 'pc-1']);
    const liked = state({ clans: clans(consul({ relationship: 100 }), leader({ id: 'old' })) });
    expect(dictatorCandidates(liked, 'consul-a').map(c => c.id)).toEqual(['pc-1', 'old']);
  });
});

describe('a player consul', () => {
  test('chooses whom to name', () => {
    const named = nameDictator(playerConsul(), 'old')!;
    expect(sittingDictator(named)?.id).toBe('old');
    expect(named.clans[0].leaders[1].turnsLeftInOffice).toBe(dictatorOffice.termSeasons);
    expect(playerCanName(named)).toBe(false);
  });

  test('is not pre-empted by the other consul', () => {
    const ticked = tickDictatorship(playerConsul());
    expect(sittingDictator(ticked.state)).toBeNull();
    expect(ticked.events.join(' ')).toMatch(/name a Dictator/);
  });

  test('without a house consul the player cannot name anyone', () => {
    expect(nameDictator(state(), 'old')).toBeNull();
  });
});

describe('an NPC consul', () => {
  test('names the man of most merit', () => {
    const { state: after } = tickDictatorship(state());
    expect(sittingDictator(after)?.id).toBe('old');
  });

  test('can name a man of the house, who serves the usual term', () => {
    const { state: after } = tickDictatorship(state({ clans: clans(consul()), heldOffices: ['consul'] }));
    expect(after.family[0]).toMatchObject({ officeId: 'dictator', officeSeasons: dictatorOffice.termSeasons });
    expect(after.heldOffices).toContain('dictator');
    expect(after.family[0].heldOffices).toContain('dictator');
    expect(after.pendingEvents.map(e => e.defId)).toContain('evt-dictator-named');
  });

  test('names nobody while a Dictator overstays', () => {
    const { state: after } = tickDictatorship(state({ flags: { 'dictator-overstaying': true } }));
    expect(sittingDictator(after)).toBeNull();
  });
});

describe('refusing to resign', () => {
  const sitting = (overrides: Partial<GameState> = {}) =>
    state({
      family: [man({ officeId: 'dictator', officeSeasons: 1 })],
      ...overrides,
    });

  test('opens once the emergency has passed', () => {
    expect(tickDictatorship(sitting({ crisis: crisis() })).state.flags.dictatorshipCrisisResolved).toBe(true);
  });

  test('opens as soon as the Dictator\'s own action ends the emergency', () => {
    useGameStore.setState(sitting({ crisis: crisis(threshold + 5) }) as never);
    useGameStore.setState({ fides: 100 });
    useGameStore.getState().takeOfficeAction('resolve-crisis', 'pc-1');
    expect(useGameStore.getState().flags.dictatorshipCrisisResolved).toBe(true);
  });

  test('is closed during the emergency, and after the term', () => {
    const flags = { dictatorshipCrisisResolved: true };
    expect(tickDictatorship(sitting({ flags })).state.flags.dictatorshipCrisisResolved).toBeUndefined();
    const over = state({ crisis: crisis(), flags });
    expect(tickDictatorship(over).state.flags.dictatorshipCrisisResolved).toBeUndefined();
  });
});

describe('"Suspend All Trials"', () => {
  const suspended = { dictatorTrialSuspension: true };
  const overstaying = { ...suspended, 'dictator-overstaying': true };
  const accused = (overrides: Partial<GameState> = {}) => state({
    family: [man({ corruptionScore: 90 })], trials: [], tribuneHolder: null,
    familyReputations: { c: -50 }, electionRivals: [], ...overrides,
  });
  const hostile = [{ id: 'c', name: 'Clan', influence: 40, leaders: [leader({ relationship: -100 })] }] as unknown as Clan[];

  test('holds while a man of the house is Dictator', () => {
    const s = state({ family: [man({ officeId: 'dictator' })], flags: suspended });
    expect(trialsSuspended(s)).toBe(true);
    expect(syncDictatorPower(s).flags.dictatorTrialSuspension).toBe(true);
  });

  test('is cleared when the term ends', () => {
    const s = state({ flags: suspended });
    expect(trialsSuspended(s)).toBe(false);
    expect(syncDictatorPower(s).flags.dictatorTrialSuspension).toBeUndefined();
  });

  test('lasts while he overstays, and ends if he dies', () => {
    const s = state({ flags: overstaying, dictatorOverstayerId: 'pc-1' });
    expect(trialsSuspended(s)).toBe(true);
    const dead = syncDictatorPower({ ...s, family: [man({ id: 'heir' })] });
    expect(dead.flags.dictatorTrialSuspension).toBeUndefined();
    expect(dead.flags['dictator-overstaying']).toBeUndefined();
    expect(dead.dictatorOverstayerId).toBeNull();
  });

  test('records the man who refuses', () => {
    const s = state({
      family: [man(), man({ id: 'son', isPlayer: false, officeId: 'dictator' })],
      flags: overstaying, dictatorOverstayerId: null,
    });
    expect(syncDictatorPower(s).dictatorOverstayerId).toBe('son');
  });

  test('lets trials be brought again afterwards', () => {
    const s = accused({ clans: hostile, flags: suspended });
    expect(shouldTriggerTrial(s, () => 0)).not.toBeNull();
    expect(shouldTriggerTrial({ ...s, family: [man({ officeId: 'dictator', corruptionScore: 90 })] }, () => 0)).toBeNull();
  });

  test('the agenda says a frozen trial is suspended', () => {
    useGameStore.getState().startGame();
    const base = useGameStore.getState();
    const pater = base.family.find(c => c.isPlayer)!;
    const trial = buildTrialState({
      id: 't', seat: 'defense', charge: 'corruption' as never, chargeSource: 'corruption' as never,
      prosecutor: { kind: 'leader', leaderId: 'l' }, defendant: { kind: 'family', characterId: pater.id },
      filedSeason: 1, startsSeason: base.turnNumber + 1, initialNpcStrength: 90, speakerId: pater.id,
    });
    const item = generateAgenda({
      ...base,
      trials: [trial],
      flags: { ...base.flags, ...suspended },
      family: base.family.map(c => (c.isPlayer ? { ...c, officeId: 'dictator' } : c)),
    }).find(i => i.id === 'agenda-trial-t')!;
    expect(item.severity).toBe('info');
    expect(item.detail).toContain('Suspended by the Dictator');
  });

  test('a trial under way stands still until it ends', () => {
    const trial = buildTrialState({
      id: 't', seat: 'defense', charge: 'corruption' as never, chargeSource: 'corruption' as never,
      prosecutor: { kind: 'leader', leaderId: 'l' }, defendant: { kind: 'family', characterId: 'pc-1' },
      filedSeason: 1, startsSeason: 0, initialNpcStrength: 30, speakerId: 'pc-1',
    });
    useGameStore.getState().startGame();
    const base = useGameStore.getState();
    const pater = base.family.find(c => c.isPlayer)!;
    const due = { ...trial, defendant: { kind: 'family' as const, characterId: pater.id }, startsSeason: base.turnNumber + 2 };
    const { nextState } = processSeason({
      ...base,
      trials: [due],
      flags: { ...base.flags, ...suspended },
      family: base.family.map(c => (c.isPlayer ? { ...c, officeId: 'dictator', officeSeasons: 4 } : c)),
    });
    expect(nextState.trials[0]).toMatchObject({
      status: 'preparing', startsSeason: due.startsSeason + 1, npcStrength: due.npcStrength,
    });
  });
});
