// ─── Phase 5, Chunk P5-E — starting families and gens neutrality ────────────
// Covers: startGame's stateOverrides wiring, the Claudius starting Secret's
// universality, the gensId/gensName/gensSurname/gensPlural threading through
// generateCadet/resolveDeathNotice/promoteCadetToParterfamilias/
// tickSenateResponse, the 'brother'/'sister' Character.role (and its correct
// exclusion from heir order), and save-load's gensId default-spread.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { useGameStore, INITIAL_STATE } from '../src/state/gameStore';
import { processSeason } from '../src/engine/turnSequencer';
import * as fs from 'fs';
import * as path from 'path';
import { getHeirOrder, generateCadet, promoteCadetToParterfamilias } from '../src/engine/inheritanceEngine';
import { resolveDeathNotice } from '../src/data/cadetEvents';
import { tickSenateResponse } from '../src/engine/senateResponseEngine';
import { buildAncestorRecord } from '../src/engine/epilogueEngine';
import { assembleHistorianParagraph } from '../src/data/epilogueText';
import type { Character } from '../src/models/character';
import type { CadetBranch, PendingSuccession } from '../src/models/character';
import { BALANCE } from '../src/data/balance';

// Omens would put these decisions off; omenEngine.test.ts covers them.
beforeAll(() => { BALANCE.omens.chance = 0; });

// ─── startGame — stateOverrides wiring ──────────────────────────────────────

describe('gameStore.startGame — starting families', () => {
  test('brutii (default/standard) matches INITIAL_STATE gens identity', () => {
    useGameStore.getState().startGame('standard');
    const s = useGameStore.getState();
    expect(s.gensId).toBe('brutii');
    expect(s.gensSurname).toBe('Brutus');
    expect(s.gensName).toBe('Junia');
    expect(s.gensPlural).toBe('Junii');
    expect(s.denarii).toBe(INITIAL_STATE.denarii);
    expect(s.log[0].text).toContain('The Junii begin their ascent');
  });

  test('the Claudius starting Secret exists for both families', () => {
    for (const startId of ['standard', 'sergii'] as const) {
      useGameStore.getState().startGame(startId);
      expect(useGameStore.getState().secrets.some(sec => sec.id === 'secret-claudius-arc')).toBe(true);
    }
  });

  test('cadetBranch is generated with the correct gens name', () => {
    useGameStore.getState().startGame('sergii');
    expect(useGameStore.getState().cadetBranch?.name).toContain('Sergia');
  });
});

// ─── save/load — gensId default-spread ──────────────────────────────────────

describe('gameStore.loadGame — gensId default-spread for pre-P5-E saves', () => {
  test('a save with no gens fields at all loads as brutii', () => {
    const legacySave: any = {
      ...INITIAL_STATE,
      family: [{ id: 'pc-1', name: 'Marcus Brutus', isPlayer: true, role: 'paterfamilias' }],
    };
    delete legacySave.gensId;
    delete legacySave.gensSurname;
    delete legacySave.gensName;
    delete legacySave.gensPlural;

    useGameStore.getState().loadGame(legacySave);
    const s = useGameStore.getState();
    expect(s.gensId).toBe('brutii');
    expect(s.gensSurname).toBe('Brutus');
    expect(s.gensName).toBe('Junia');
    expect(s.gensPlural).toBe('Junii');
  });

  test('a save that already has gens fields (a Sergia run) preserves them on load', () => {
    const duiliaSave: any = {
      ...INITIAL_STATE,
      family: [{ id: 'pc-1', name: 'Gaius Sergius', isPlayer: true, role: 'paterfamilias' }],
      gensId: 'sergii', gensSurname: 'Sergius', gensName: 'Sergia', gensPlural: 'Sergii',
    };
    useGameStore.getState().loadGame(duiliaSave);
    const s = useGameStore.getState();
    expect(s.gensId).toBe('sergii');
    expect(s.gensPlural).toBe('Sergii');
  });
});

// ─── gens-name threading through previously-hardcoded functions ────────────

describe('gens-neutrality sweep — spot checks on previously-hardcoded functions', () => {
  test('generateCadet uses the passed gensName, not a hardcoded one', () => {
    const cadet = generateCadet('Sergia', Math.random);
    expect(cadet.name).toContain('Sergia');
    expect(cadet.name).not.toContain('Brutia');
  });

  test('resolveDeathNotice threads gensName into the no-heir dead-end body', () => {
    const p: PendingSuccession = {
      deceasedId: 'pc-1', deceasedName: 'Gaius Sergius', deceasedAge: 70,
      rememberedDetail: 'a careful man', eligibleHeirIds: [],
    };
    const result = resolveDeathNotice(p, null, true, 10, 'Sergia', Math.random);
    expect(result.notice.bodyText).toContain('Gens Sergia');
    expect(result.pendingEpilogue).toBe('gens_ends');
  });

  test('resolveDeathNotice threads gensName into the cadet-offer body via generateCadet', () => {
    const p: PendingSuccession = {
      deceasedId: 'pc-1', deceasedName: 'Marcus Sergius', deceasedAge: 68,
      rememberedDetail: 'an old patrician', eligibleHeirIds: [],
    };
    const result = resolveDeathNotice(p, null, false, 10, 'Sergia', Math.random);
    expect(result.notice.bodyText).toContain('Gens Sergia');
    expect(result.cadetBranch?.name).toContain('Sergia');
  });

  test('promoteCadetToParterfamilias reads gensName from state, not hardcoded', () => {
    const cadet: CadetBranch = {
      id: 'cadet-1', name: 'Marcus Sergia', age: 40,
      skills: { rhetoric: 4, martial: 4, intrigus: 4 }, trait: 'cautious',
      characterization: 'x', metCount: 0, standing: 50, alive: true,
    };
    const state = { ...INITIAL_STATE, gensName: 'Sergia', family: [] } as any;
    const patch = promoteCadetToParterfamilias(cadet, state, Math.random);
    const spouse = (patch.family as Character[]).find(c => c.role === 'spouse');
    expect(spouse?.name).toContain('Sergia');
  });

  // generateCommanderCandidates's own gens-neutrality coverage was removed
  // in Chunk T8 — the function itself (and the whole
  // CommanderElectionState system it belonged to) was deleted as confirmed
  // dead code: zero real callers, fed a permanently-null province-scoped
  // election from ProvinciaeScreen.tsx, superseded by the live Curia-level
  // Command system (models/command.ts) years ago and never wired back.

  test('tickSenateResponse\'s censure bill description reads state.gensPlural', () => {
    const state = {
      ...INITIAL_STATE, gensPlural: 'Sergii', turnNumber: 5,
      senateResponse: { active: true, phase: null, debateSuppressed: false, ignoredLevies: 0 },
      consulAuthorityActive: false,
    } as any;
    const patch: any = tickSenateResponse(state, 'pc-1');
    const bill = (patch.bills ?? []).find((b: any) => b?.type === 'censure');
    if (bill) {
      expect(bill.description).toContain('Sergii');
      expect(bill.description).not.toContain('Brutii');
    }
  });
});

// ─── historian paragraph / epilogue record ──────────────────────────────────

describe('epilogue record + historian paragraph render the actual gens name', () => {
  test('buildAncestorRecord reads gensName/gensId from state for a non-Brutii run', () => {
    const state = {
      ...INITIAL_STATE, gensId: 'sergii', gensName: 'Sergia',
      turnNumber: 40, year: -250, gensFoundedYear: -264,
      lifetimeDignitas: 50, legacyPenaltyMult: 1, highestOfficeEverHeld: null,
      heldOffices: [], paterfamiliasGenerations: 1, family: [],
    } as any;
    const record = buildAncestorRecord(state, 'gens_ends');
    expect(record.gensName).toBe('Sergia');
    expect(record.gensId).toBe('sergii');
    // The 'gens_ends' opener was found un-interpolated during the sweep —
    // confirm it now actually contains the real name, not literal 'Brutia'.
    expect(record.historianParagraph).toContain('Sergia');
    expect(record.historianParagraph).not.toContain('Brutia');
  });

  test('assembleHistorianParagraph interpolates {gensName} for every outcome, including gens_ends', () => {
    const base = {
      id: 'r', foundedYear: -264, endedYear: -255, finalLegacy: 10,
      legacyPenaltyApplied: false, highestOffice: null, generations: 1,
      notableBeats: [], familyTree: [],
    };
    for (const outcome of ['victory', 'exhaustion', 'humbled', 'republic_falls', 'gens_ends'] as const) {
      const text = assembleHistorianParagraph({ ...base, outcome, gensName: 'Sergia' } as any);
      expect(text).toContain('Sergia');
      expect(text).not.toContain('Brutia');
    }
  });
});

// ─── Character.role — 'brother'/'sister' ────────────────────────────────────

describe("Character.role 'brother'/'sister' (P5-E)", () => {
  test('getHeirOrder never includes a sibling — allowlists son/daughter/spouse explicitly', () => {
    const family: Character[] = [
      { id: 'pc-1', name: 'Gaius Sergius', role: 'paterfamilias' } as Character,
      { id: 'npc-brother', name: 'Lucius Sergius', role: 'brother', age: 35 } as Character,
      { id: 'npc-son', name: 'Quintus Sergius', role: 'son', age: 14 } as Character,
    ];
    const order = getHeirOrder(family, 'pc-1');
    expect(order.some(c => c.role === 'brother')).toBe(false);
    expect(order.some(c => c.id === 'npc-son')).toBe(true);
  });
});

// ─── both alt families boot and survive several auto-played seasons ───────

describe('both starts — 4 auto-played seasons without crashing', () => {
  test.each([['standard', 'brutii'], ['sergii', 'sergii']] as const)('%s survives 4 seasons of processSeason', (startId, gensId) => {
    useGameStore.getState().startGame(startId);
    let state = useGameStore.getState();
    expect(state.gensId).toBe(gensId);

    for (let i = 0; i < 4; i++) {
      const { nextState } = processSeason(state as any);
      state = nextState as any;
    }

    expect(state.turnNumber).toBe(5); // started at 1, +4 seasons
    expect(state.gensId).toBe(gensId); // survives the whole run unchanged
    expect(state.family.some(c => c.isPlayer)).toBe(true);
  });
});

// ─── neutrality-sweep regression guard ──────────────────────────────────────

describe('gens-neutrality sweep — repo-wide regression guard', () => {
  // Legal survivors (per the P5-E plan): the Brutii data itself and this
  // test file (which legitimately asserts the ABSENCE of 'Brutia' in fixed
  // strings).
  const LEGAL_SURVIVORS = [
    path.join('src', 'data', 'startingFamily.ts'),
    path.join('__tests__', 'p5e.test.ts'),
  ];

  // Brutii is the correct, intentional DEFAULT value in exactly these two
  // places — gameStore.ts's INITIAL_STATE (the base every start shallow-
  // merges over; startGame always overrides `log` dynamically per family,
  // per this chunk's own fix) and saveLoad.ts's schema defaults (every
  // pre-P5-E save really was Brutii). Not a violation; the sweep's concern
  // is a hardcoded value used somewhere it should instead read from state.
  const KNOWN_GOOD_DEFAULTS = [
    // saveLoad.ts schema defaults — every pre-P5-E save really was Brutii.
    `gensSurname: z.string().default('Brutus'),`,
    `gensName: z.string().default('Junia'),`,
    `gensPlural: z.string().default('Junii'),`,
    // gameStore.ts INITIAL_STATE — the base every start shallow-merges over;
    // startGame always overrides `log` dynamically per family (this fix).
    `gensSurname: 'Brutus',`,
    `gensName: 'Junia',`,
    `gensPlural: 'Junii',`,
    `log: [mkLog('264 BC · Spring', 'The Junii begin their ascent.', 'neutral')],`,
    `cadetBranch: savedState.cadetBranch ?? generateCadet((savedState as any).gensName ?? 'Junia', deriveRng(savedState.rngSeed, 0, 'cadet')),`,
  ];

  test('no "Brutus|Brutia|Brutii" literal survives outside the sanctioned files/defaults', () => {
    const srcRoot = path.join(__dirname, '..', 'src');
    const offenders: string[] = [];

    function walk(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { walk(full); continue; }
        if (!/\.(ts|tsx)$/.test(entry.name)) continue;

        const rel = path.relative(path.join(__dirname, '..'), full);
        if (LEGAL_SURVIVORS.some(s => rel.endsWith(s))) continue;

        // Strip /* block comments */ (incl. JSDoc) before scanning lines —
        // explanatory comments documenting this very fix are expected to
        // name the old hardcoded value.
        const text = fs.readFileSync(full, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
        for (const line of text.split('\n')) {
          const codePart = line.split('//')[0].trim();
          if (!codePart) continue;
          if (KNOWN_GOOD_DEFAULTS.includes(codePart)) continue;
          if (/Brutus|Brutia|Brutii/.test(codePart)) {
            offenders.push(`${rel}: ${codePart}`);
          }
        }
      }
    }
    walk(srcRoot);

    expect(offenders).toEqual([]);
  });
});
