// Household staff ticket 05 — a tutor, through the store with a fixed seed.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore } from '../src/state/gameStore';
import { saveProvider } from '../src/state/saveLoad';
import { assignOptions, dismissalLoss } from '../src/engine/staffEngine';
import { releaseAssignments } from '../src/engine/staffAssign';
import { applyChildPassiveGrowth } from '../src/engine/inheritanceEngine';
import { listBlockOptions } from '../src/engine/dayEngine';
import { effectiveSkill } from '../src/engine/skillEngine';
import { makeSeededRng } from '../src/utils/seededRng';
import { BALANCE } from '../src/data/balance';
import type { Character } from '../src/models/character';
import type { Staff } from '../src/models/staff';

const store = () => useGameStore.getState();
const S = BALANCE.staff;

beforeEach(() => {
  store().startGame('standard');
  useGameStore.setState({
    rngSeed: 1, summonses: [], denarii: 500,
    seasonPlan: { morning: null, midday: null, afternoon: null, evening: null },
  });
});

const son = () => store().family.find(c => c.role === 'son')!;
const daughter = () => store().family.find(c => c.role === 'daughter')!;
const tutor = () => store().staff.find(s => s.role === 'tutor')!;

function hireTutor() {
  store().searchStaff('tutor', 'morning');
  store().hireStaff(store().staffSearches[0].candidates[0].id);
  return tutor();
}

/** A second son, so that the tutor can be moved between two. */
function addSon(): Character {
  const second = { ...son(), id: 'second-son', name: 'Titus', age: 9 };
  useGameStore.setState({ family: [...store().family, second] });
  return second;
}

const lesson = (pupilId: string) =>
  listBlockOptions(store(), 'afternoon').find(o => o.choice.option === 'teach-son' && o.choice.targetId === pupilId)!.gains;

const base = Math.round(BALANCE.day.teachSon.chance * 100);
const part = () => Math.round(effectiveSkill(tutor(), 'rhetoric') * S.tutorLessonPerRhetoric * 100);

describe('a tutor', () => {
  it('is given to a young relative, and moved at no cost, the bonus with them', () => {
    const second = addSon();
    const person = hireTutor();
    const before = { denarii: store().denarii, caseWork: store().caseWork };
    expect(lesson(son().id)).toContain(`(${base}% chance)`);

    store().assignStaff(person.id, son().id);
    expect(lesson(son().id)).toContain(`(${base + part()}% chance; ${person.name}, tutor +${part()})`);
    expect(lesson(second.id)).toContain(`(${base}% chance)`);

    store().assignStaff(person.id, second.id);
    expect(lesson(son().id)).toContain(`(${base}% chance)`);
    expect(lesson(second.id)).toContain(`${person.name}, tutor +${part()}`);

    store().assignStaff(person.id, null);
    expect(tutor().assignedTo).toBeUndefined();
    expect(lesson(second.id)).toContain(`(${base}% chance)`);
    expect({ denarii: store().denarii, caseWork: store().caseWork }).toEqual(before);
  });

  it('cannot be given to one who is grown', () => {
    const person = hireTutor();
    const pater = store().family.find(c => c.isPlayer)!;
    const option = assignOptions(store(), person).find(o => o.id === pater.id)!;
    expect(option).toMatchObject({ disabled: true, detail: 'Too old for a tutor' });
    store().assignStaff(person.id, pater.id);
    expect(tutor().assignedTo).toBeUndefined();
  });

  it('shows what each pupil would gain', () => {
    const person = hireTutor();
    const detail = (id: string) => assignOptions(store(), person).find(o => o.id === id)!.detail;
    expect(detail(son().id)).toBe(`Lesson odds ${base}% → ${base + part()}% · grows better`);
    expect(detail(daughter().id)).toBe('No lessons to take · grows better');
  });

  it('names only what they add when the odds top out, and what dismissal takes', () => {
    const person = hireTutor();
    store().assignStaff(person.id, son().id);
    const odds = base + part();
    expect(dismissalLoss(store(), tutor())).toBe(`${son().name}, lesson odds ${odds}% → ${base}%. `);

    jest.replaceProperty(S, 'tutorLessonPerRhetoric', 1);
    expect(lesson(son().id)).toContain(`(100% chance; ${person.name}, tutor +${100 - base})`);
  });

  it('is replaced by one who takes over the pupil', () => {
    store().assignStaff(hireTutor().id, son().id);
    store().searchStaff('tutor', 'afternoon');
    const next = store().staffSearches[0].candidates[0];
    store().hireStaff(next.id, true);
    expect(tutor()).toMatchObject({ id: next.id, assignedTo: son().id });
  });

  it('keeps the pupil through a save and reload', async () => {
    store().assignStaff(hireTutor().id, son().id);
    await saveProvider.save(store());
    useGameStore.setState({ staff: [] });
    store().loadGame((await saveProvider.load())!);
    expect(tutor().assignedTo).toBe(son().id);
  });
});

describe('growth with a tutor', () => {
  const grown = (family: Character[], id: string, pupilId?: string) => {
    const rng = makeSeededRng(7);
    const chance = 5 * S.tutorGrowthPerRhetoric;
    let next = family;
    for (let year = 0; year < 5; year++) {
      next = applyChildPassiveGrowth(next, rng, pupilId ? { pupilId, chance } : undefined);
    }
    const { rhetoric, martial, intrigus } = next.find(c => c.id === id)!.skills;
    return rhetoric + martial + intrigus;
  };

  it('is better than without one from the same seed, for a child born in play', () => {
    const [father, mother] = store().family;
    const child: Character = {
      ...son(), id: 'born', age: 11, parentIds: [father.id, mother.id],
      skills: { rhetoric: 1, martial: 1, intrigus: 1 },
    };
    const family = [father, mother, child];
    expect(grown(family, 'born', 'born')).toBeGreaterThan(grown(family, 'born'));
  });

  it('treats the starting children as those born in play, old saves too', async () => {
    const parents = store().family.slice(0, 2).map(c => c.id);
    for (const c of [son(), daughter()]) expect(c.parentIds).toEqual(parents);

    useGameStore.setState({ family: store().family.map(({ parentIds: _, ...c }) => c) });
    await saveProvider.save(store());
    store().loadGame((await saveProvider.load())!);
    for (const c of [son(), daughter()]) expect(c.parentIds).toEqual(parents);
  });

  it('comes at the turn of the year to the pupil', () => {
    store().assignStaff(hireTutor().id, daughter().id);
    // Certain growth, whatever the roll: effective skill tops out, so the
    // chance per point is raised.
    jest.replaceProperty(S, 'tutorGrowthPerRhetoric', 1);
    const before = daughter().skills.martial;
    const year = store().year;
    while (store().year === year) store().endSeason();
    expect(daughter().skills.martial).toBe(before + 1);
  });
});

describe('when the pupil is gone', () => {
  it('leaves the tutor with nobody when they are grown, and says so', () => {
    const person = hireTutor();
    const { id, name } = son();
    store().assignStaff(person.id, id);
    useGameStore.setState({ family: store().family.map(c => (c.id === id ? { ...c, age: 18 } : c)) });
    store().endSeason();
    expect(tutor().assignedTo).toBeUndefined();
    expect(store().seasonOverlayEvents).toContain(`${name} is grown. ${person.name} has nobody to teach.`);
  });

  it('does the same when they have died', () => {
    const person: Staff = { ...hireTutor(), assignedTo: son().id };
    const family = store().family.filter(c => c.id !== son().id);
    const { staff, notices } = releaseAssignments([person], family, store().family);
    expect(staff[0].assignedTo).toBeUndefined();
    expect(notices).toEqual([`${son().name} is gone. ${person.name} has nobody to teach.`]);
  });
});
