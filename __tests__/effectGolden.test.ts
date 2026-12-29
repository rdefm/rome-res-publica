// Ticket 04 — registry dispatch must not change what any valid effect does.
// The fixture was recorded from the resolver as it stood BEFORE the effect
// registry. Re-record (RECORD_EFFECT_GOLDEN=1) only when a token's behaviour is
// meant to change.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import * as fs from 'fs';
import * as path from 'path';
import { INITIAL_STATE } from '../src/state/gameStore';
import type { GameState } from '../src/state/gameStore';
import { applyEffectString } from '../src/engine/resourceEngine';
import { buildRefuseMamertineBill } from '../src/engine/effectRegistry';
import { collectEffectSources } from '../scripts/contentEffects';
import { makeSeededRng } from '../src/utils/seededRng';

const FIXTURE = path.join(__dirname, 'fixtures', 'effect-golden.json');

/** Mid-range values and one of everything a token can act on, so no handler
 *  is skipped or clamped into looking identical. */
function makeState(): GameState {
  const player = INITIAL_STATE.family.find(c => c.isPlayer)!;
  const client = (type: string) => ({
    id: `client-${type}`, name: `The ${type}`, type, flavourTitle: '', flavourText: '',
    bonus: {}, acquiredTurn: 1,
  });
  return {
    ...INITIAL_STATE,
    turnNumber: 10,
    fides: 100,
    denarii: 1000,
    lifetimeDignitas: 100,
    crisisLevel: 40,
    popularesRel: 5,
    optimatesRel: 5,
    rome: { stability: 50, plebs: 50, treasury: 50 },
    clients: [client('muscle'), client('publicSupport'), client('votingSway')],
    family: [
      ...INITIAL_STATE.family,
      { ...player, id: 'heir-1', name: 'Heir', isPlayer: false, age: 15 },
    ],
    cadetBranch: {
      id: 'cadet-1', name: 'Gaius', age: 30, skills: { rhetoric: 3, martial: 3, intrigus: 3 },
      trait: player.traits[0], characterization: '', metCount: 0, standing: 50, alive: true,
    },
    pendingSuccession: {
      deceasedId: player.id, deceasedName: player.name, deceasedAge: 60,
      rememberedDetail: '', eligibleHeirIds: ['heir-1'],
    },
    wars: [{
      id: 'war-carthage-1', active: true, enemyId: 'carthage', scale: 'major', provinceId: null,
      warScore: 0, startedTurn: 1, weariness: 0, enemyWeariness: 0, momentum: 0, treaty: null,
      phase: 'opening', ignitedYear: -264, endedYear: null, terminalOutcome: null,
      peaceOffered: false, lastFundingOfferTurn: 0,
    }],
  } as unknown as GameState;
}

function run(effect: string, state: GameState): unknown {
  const patch = applyEffectString(effect, state, { rng: makeSeededRng(1234) });
  // JSON round-trip so the live patch compares like the stored one.
  return JSON.parse(JSON.stringify(patch));
}

describe('applyEffectString — golden results for every content effect', () => {
  const quiet = jest.spyOn(console, 'log').mockImplementation(() => {});
  afterAll(() => quiet.mockRestore());

  if (process.env.RECORD_EFFECT_GOLDEN) {
    test('record', () => {
      const state = makeState();
      const golden: Record<string, unknown> = {};
      for (const effect of collectEffectSources().map(s => s.effect).sort()) {
        golden[effect] = run(effect, state);
      }
      fs.writeFileSync(FIXTURE, JSON.stringify(golden, null, 1) + '\n');
    });
    return;
  }

  const golden: Record<string, unknown> = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));

  // The one deliberate change: the old resolver only looked for this bare token
  // among colon tokens, so it was silently dropped and the bill never tabled.
  const MAMERTINE = 'setFlag:messanaResolved:true|tableRefuseMamertineBill';

  test.each(Object.keys(golden).filter(e => e !== MAMERTINE))('%s', effect => {
    expect(run(effect, makeState())).toEqual(golden[effect]);
  });

  test('refusing Messana now also tables the motion (previously dropped)', () => {
    const state = makeState();
    expect(run(MAMERTINE, state)).toEqual({
      ...(golden[MAMERTINE] as object),
      bills: [...state.bills, buildRefuseMamertineBill(state.year)],
    });
  });
});
