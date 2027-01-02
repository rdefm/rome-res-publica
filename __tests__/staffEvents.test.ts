// Household staff ticket 13 — events that ask about, cast, hire, dismiss and
// change staff, through the store with a fixed seed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { EVENT_PACKAGES } from '../src/data/packages';
import { viewCard } from '../src/engine/cardRunner';
import { fillCast } from '../src/engine/castEngine';
import { evalCondition, getEventPackage, isEventEligible } from '../src/engine/eventEngine';
import { lintPackage } from '../src/engine/packageLint';
import { gameEffectRefs } from '../src/engine/lintRefs';
import { processSeason } from '../src/engine/turnSequencer';
import { choose, startPlay, type Play } from '../tools/event-tool/play';
import { PERSONAL_AMBITIONS } from '../src/data/personalAmbitions';
import type { EventPackage } from '../src/models/eventPackage';
import type { Staff } from '../src/models/staff';

const PKG: EventPackage = {
  id: 'pkg-test-staff',
  trigger: 'queued',
  conditions: [],
  weight: 1,
  cast: [{ role: 'man', from: 'staff', staffRole: 'bodyguard', withoutTrait: 'pious' }],
  start: 'ask',
  cards: [{
    id: 'ask', title: '{man} at the door', body: '{man} waits.', image: 'portrait-paterfamilias',
    choices: [
      {
        id: 'change',
        label: 'Have words',
        success: {
          effects: 'loyalty:{man}:-10|strain:bodyguard:12|addTrait:{man}:iron_will|revealTrait:{man}',
          followUp: { card: 'back', after: 2 },
        },
      },
      { id: 'dismiss', label: 'Send {man} away', success: { effects: 'dismissStaff:{man}' } },
      { id: 'later', label: 'Later', success: { followUp: { card: 'back', after: 1 } } },
      { id: 'hire', label: 'Take another', success: { effects: 'hireStaff:bodyguard:Brennus' } },
    ],
  }, {
    id: 'back', title: 'Back', body: '{man} returns.', image: 'portrait-paterfamilias',
    choices: [{ id: 'done', label: 'Done', success: {} }],
  }, {
    id: 'more', title: 'More', body: 'More.', image: 'portrait-paterfamilias',
    choices: [{ id: 'read', label: 'Read', success: { effects: 'removeTrait:{man}:iron_will|ambition:{man}:1' } }],
  }],
};

const store = () => useGameStore.getState();

function member(over: Partial<Staff> = {}): Staff {
  return {
    id: 'staff-guard', name: 'Ursus', age: 30, role: 'bodyguard', origin: 'A freedman',
    skills: { rhetoric: 2, martial: 9, intrigus: 2 }, traits: [], loyalty: 75, wage: 8, ...over,
  };
}

const guard = () => store().staff.find(s => s.role === 'bodyguard');

beforeAll(() => { EVENT_PACKAGES.push(PKG); });
afterAll(() => { EVENT_PACKAGES.splice(EVENT_PACKAGES.indexOf(PKG), 1); });

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [], denarii: 500, pendingEvents: [], activeEvent: null,
    flags: { messanaResolved: true },
  });
});

function open(over: Partial<Staff> = {}) {
  useGameStore.setState({ staff: [member(over)] });
  useGameStore.setState({
    activeEvent: {
      defId: PKG.id, firedAtTurn: store().turnNumber, targetCharacterId: 'pc-1',
      cast: fillCast(PKG.cast!, store(), () => 0)!,
    },
  });
}

const view = (id: string) => viewCard(PKG, undefined, store(), store().activeEvent!.cast)!.choices.find(c => c.id === id)!;
const said = (id: string) => view(id).success.map(l => l.text);

describe('conditions', () => {
  it('asks whether a role is filled or empty', () => {
    const filled = { type: 'staff', role: 'bodyguard', filled: true } as const;
    expect(evalCondition(filled, store())).toBe(false);
    expect(evalCondition({ ...filled, filled: false }, store())).toBe(true);
    useGameStore.setState({ staff: [member()] });
    expect(evalCondition(filled, store())).toBe(true);
  });

  it('asks about a holder by role, not counting a hidden trait', () => {
    useGameStore.setState({ staff: [member({ traits: [{ id: 'pious', source: 'birth', hidden: true }] })] });
    expect(evalCondition({ type: 'trait', id: 'pious', equals: true, who: 'bodyguard' }, store())).toBe(false);
    expect(evalCondition({ type: 'loyalty', stage: 'wavering', orWorse: true, who: 'bodyguard' }, store())).toBe(false);
  });
});

describe('casting', () => {
  it('casts by role, loyalty and trait', () => {
    const roles = [{ role: 'man', from: 'staff', loyalty: 'wavering', trait: 'pious' }] as const;
    const fit = () => fillCast([...roles], store(), () => 0)?.man.id;
    const pious = [{ id: 'pious', source: 'birth' as const }];
    useGameStore.setState({ staff: [member({ loyalty: 20, traits: pious })] });
    expect(fit()).toBe('staff-guard');
    useGameStore.setState({ staff: [member({ loyalty: 90, traits: pious })] });
    expect(fit()).toBeUndefined();
    useGameStore.setState({ staff: [member({ loyalty: 20, traits: [{ ...pious[0], hidden: true }] })] });
    expect(fit()).toBeUndefined();
  });

  it('is not eligible with nobody to cast', () => {
    expect(isEventEligible(PKG, store())).toBe(false);
    useGameStore.setState({ staff: [member()] });
    expect(isEventEligible(PKG, store())).toBe(true);
  });
});

describe('effects', () => {
  it('changes the cast member', () => {
    open({ traits: [{ id: 'cautious', source: 'birth', hidden: true }] });
    const lines = said('change');
    expect(lines).toContain('-10 loyalty from Ursus');
    expect(lines).toContain('You learn what was not clear about Ursus');
    expect(lines.join()).not.toMatch(/Cautious/);
    store().resolveEvent('change');
    expect(guard()!.loyalty).toBe(65);
    expect(guard()!.strain).toBe(12);
    expect(guard()!.traits.map(t => t.id)).toContain('iron_will');
    expect(guard()!.traits.every(t => !t.hidden)).toBe(true);
  });

  it('takes a trait and moves what is known of their ambition', () => {
    open({ traits: [{ id: 'iron_will', source: 'birth' }], personalAmbition: { id: PERSONAL_AMBITIONS[0].id, knowledge: 'unknown' } });
    useGameStore.setState({ activeEvent: { ...store().activeEvent!, cardId: 'more' } });
    store().resolveEvent('read');
    expect(guard()!.traits).toEqual([]);
    expect(guard()!.personalAmbition!.knowledge).not.toBe('unknown');
  });

  it('dismisses, and the relative loses the bonus at once', () => {
    open({ assignedTo: 'pc-1' });
    expect(said('dismiss')).toContain('Ursus is dismissed');
    store().resolveEvent('dismiss');
    expect(store().staff).toHaveLength(0);
    expect(store().family.find(c => c.isPlayer)!.attendants).toBeUndefined();
  });

  it('says who is replaced before the choice, and hires what it said', () => {
    open({ assignedTo: 'pc-1' });
    const line = said('hire').find(t => t.startsWith('Brennus joins'))!;
    expect(line).toMatch(/replacing Ursus$/);
    store().resolveEvent('hire');
    expect(guard()).toMatchObject({ name: 'Brennus', assignedTo: 'pc-1' });
    expect(line).toContain(`${guard()!.wage} `);
    expect(store().staff).toHaveLength(1);
  });

  it('drops a queued card whose cast member is sent away', () => {
    open();
    const queued = { ...store().activeEvent! };
    useGameStore.setState({ pendingEvents: [queued] });
    store().resolveEvent('dismiss');
    expect(store().activeEvent).toBeNull();
    expect(store().pendingEvents).toHaveLength(0);
  });

  it('drops a follow-up whose cast member has gone', () => {
    open();
    store().resolveEvent('later');
    useGameStore.setState({ staff: [] });
    const next = processSeason(store()).nextState;
    expect([next.activeEvent, ...(next.pendingEvents ?? [])].some(e => e?.defId === PKG.id)).toBe(false);
  });

  it('survives a save and reload with staff in the cast', async () => {
    open();
    const cast = store().activeEvent!.cast;
    await saveProvider.save(store());
    const loaded = await saveProvider.load();
    expect(loaded?.activeEvent?.cast).toEqual(cast);
  });
});

describe('content', () => {
  const refs = { effects: gameEffectRefs([PKG.id]), images: new Set(['portrait-paterfamilias']) };

  it('passes the content check', () => {
    // 'more' is only opened by the tests.
    expect(lintPackage(PKG, refs)).toEqual([`${PKG.id} › more: unreachable card`]);
  });

  it('rejects a later card that goes on with one sent away', () => {
    const pkg = {
      ...PKG,
      cards: PKG.cards.map(c => (c.id !== 'ask' ? c : {
        ...c, choices: [{ id: 'x', label: 'X', success: { effects: 'dismissStaff:{man}', next: 'back' } }],
      })),
    };
    expect(lintPackage(pkg, refs).join()).toMatch(/goes on with 'man'/);
  });

  it('rejects an unknown role and a member of staff where a client is wanted', () => {
    const bad = (effects: string) => lintPackage({
      ...PKG, cards: [{ ...PKG.cards[0], choices: [{ id: 'x', label: 'X', success: { effects } }] }],
    }, refs);
    expect(bad('dismissStaff:cook').join()).toMatch(/no such member of staff/);
    expect(bad('loseClient:{man}').join()).toMatch(/is a staff role/);
  });
});

describe('the event tool', () => {
  it('plays a staff event from a filled role', () => {
    const play = startPlay(PKG, { staff: ['bodyguard'] }, 1) as Play;
    expect(play.instance!.cast!.man).toBeDefined();
    expect(choose(PKG, play, 'dismiss').state.staff).toHaveLength(0);
    expect(choose(PKG, play, 'hire').state.staff.map(s => s.name)).toEqual(['Brennus']);
  });
});

describe('the tutor event', () => {
  const tutor = () => getEventPackage('evt-dom-tutor')!;

  it('puts Philocrates in the household', () => {
    expect(isEventEligible(tutor(), store())).toBe(true);
    useGameStore.setState({
      activeEvent: { defId: tutor().id, firedAtTurn: store().turnNumber, targetCharacterId: 'pc-1' },
    });
    store().resolveEvent('engage-tutor');
    expect(store().staff).toMatchObject([{ role: 'tutor', name: 'Philocrates' }]);
    expect(store().denarii).toBe(480);
    expect(isEventEligible(tutor(), store())).toBe(false);
  });
});
