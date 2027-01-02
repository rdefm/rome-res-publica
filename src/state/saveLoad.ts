import { outsideSeat } from '../engine/censorEngine';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { z } from 'zod';
import { DAY_OPTION_IDS, EMPTY_SEASON_PLAN } from '../data/dayBlocks';
import type { GameState } from './gameStore';

const BlockIdSchema = z.enum(['morning', 'midday', 'afternoon', 'evening']);

const SAVE_KEY = 'rome_save_v1';

// Phase 5, Chunk P5-I — saveVersion tracks which phase's shape a save was
// last WRITTEN against (1-5, matching the phase-plan sequence: pre-P3 saves
// predate this field entirely and read as `undefined`, not 1 — there was no
// "version 1" concept before this chunk; 5 is current/Phase 5). Written on
// every save() call; read (optionally) by loadGame/tests, never required —
// the actual migration behavior is still the existing per-field `??`
// fallback spread in gameStore.loadGame (unchanged, already tested), not a
// version-dispatch table. This stamp exists so that logic has something to
// key off in the future, and so the fixture/migration tests in
// __tests__/saveLoad.test.ts can assert on it directly.
export const CURRENT_SAVE_VERSION = 30;

// v2 is a new game: saves from an older version are not
// migrated. They are refused whole, with this message, rather than half-loaded.
export class IncompatibleSaveError extends Error {
  constructor() {
    super('This save was made with an earlier version of the game and cannot be loaded. Please start a new game.');
    this.name = 'IncompatibleSaveError';
  }
}

function parseSave(raw: string): GameState {
  const parsed = JSON.parse(raw);
  if (!(parsed?.saveVersion >= CURRENT_SAVE_VERSION)) throw new IncompatibleSaveError();
  SaveSchema.parse(parsed); // throws if invalid
  return parsed as GameState;
}

const EventCastSchema = z.record(z.string(), z.object({
  source: z.enum(['family', 'client', 'leader', 'staff']),
  id: z.string(),
  name: z.string(),
}));

const CaseStateSchema = z.record(z.string(), z.union([z.boolean(), z.number(), z.string()]));

const ScheduledFollowUpSchema = z.object({
  defId: z.string(),
  cardId: z.string(),
  fallbackCardId: z.string().optional(),
  dueTurn: z.number(),
  cast: EventCastSchema.optional(),
  caseState: CaseStateSchema.optional(),
  targetCharacterId: z.string(),
});

const OpenCaseSchema = z.object({
  defId: z.string(),
  firedAtTurn: z.number(),
  hearingTurn: z.number(),
  cast: EventCastSchema.optional(),
  caseState: CaseStateSchema.optional(),
  reports: z.array(z.string()),
  targetCharacterId: z.string(),
});

const RoleSchema = z.enum(['tutor', 'bodyguard', 'steward', 'adviser', 'spymaster', 'lieutenant']);

const HeldTraitSchema = z.object({
  id: z.string(),
  source: z.enum(['birth', 'event', 'behaviour', 'legacy', 'ambition']),
  from: z.string().optional(),
  hidden: z.boolean().optional(),
});

const CaseWorkSchema = z.object({
  block: BlockIdSchema,
  defId: z.string(),
  lead: z.string(),
  search: RoleSchema.optional(),
});

const StrainCausesSchema = z.array(z.object({ text: z.string(), turn: z.number() }));
const BehaviourSchema = z.record(z.string(), z.number());
const PersonalAmbitionSchema = z.object({
  id: z.string(),
  knowledge: z.enum(['unknown', 'hinted', 'known']),
  since: z.number().optional(),
  kin: z.array(z.string()).optional(),
  wars: z.array(z.string()).optional(),
  commands: z.array(z.string()).optional(),
});
const LapsedAmbitionSchema = z.object({ id: z.string(), turn: z.number() });

const StaffSchema = z.object({
  id: z.string(),
  assignedTo: z.string().optional(),
  name: z.string(),
  age: z.number(),
  role: RoleSchema,
  origin: z.string(),
  skills: z.object({ rhetoric: z.number(), martial: z.number(), intrigus: z.number() }),
  traits: z.array(HeldTraitSchema),
  loyalty: z.number(),
  loyaltyCauses: z.array(z.object({ text: z.string(), amount: z.number(), turn: z.number() })).optional(),
  wage: z.number(),
  wageState: z.enum(['unpaid', 'leaving']).optional(),
  paidRun: z.number().optional(),
  strain: z.number().optional(),
  strainCauses: StrainCausesSchema.optional(),
  behaviour: BehaviourSchema.optional(),
  personalAmbition: PersonalAmbitionSchema.nullable().optional(),
  ambitionLapsed: LapsedAmbitionSchema.optional(),
  onLeave: z.boolean().optional(),
  leaveBooked: z.boolean().optional(),
  warService: z.array(z.number()).optional(),
  captivity: z.object({
    status: z.enum(['awaiting_ransom', 'imprisoned']), demandDenarii: z.number(), capturedTurn: z.number(),
  }).nullable().optional(),
  away: z.boolean().optional(),
});

const EventInstanceSchema = z.object({
  cast: EventCastSchema.optional(),
  caseState: CaseStateSchema.optional(),
  defId: z.string(),
  cardId: z.string().optional(),
  caseReports: z.array(z.string()).optional(),
  firedAtTurn: z.number(),
  targetCharacterId: z.string(),
  values: z.record(z.string()).optional(),
}).passthrough();

const BlockChoiceSchema = z.object({
  option: z.enum(DAY_OPTION_IDS),
  targetId: z.string().optional(),
  guestIds: z.array(z.string()).optional(),
  favourId: z.string().optional(),
}).nullable();

const SeasonPlanSchema = z.object({
  morning: BlockChoiceSchema,
  midday: BlockChoiceSchema,
  afternoon: BlockChoiceSchema,
  evening: BlockChoiceSchema,
});

const CampaignEffortSchema = z.object({
  blockSway: z.record(z.string(), z.number()),
  pledges: z.array(z.string()),
  spoke: z.boolean(),
  favoursCalled: z.array(z.string()),
  bribed: z.array(z.string()),
  omen: z.boolean(),
  countOwed: z.boolean(),
});

const SummonsSchema = z.object({
  defId: z.string(),
  block: BlockIdSchema,
  declined: z.boolean(),
});

// Minimal Zod schema — validates the shape is correct before loading.
// Exported (Phase 5, Chunk P5-I) so migration-fixture tests can validate
// directly against it, catching schema drift precisely rather than only
// indirectly through load()/importSave()'s try/catch.
export const SaveSchema = z.object({
  // Optional/no default: an absent value means "written before this chunk,"
  // which is meaningfully different from "written at version 1" — there is
  // no version 1. See CURRENT_SAVE_VERSION's comment above.
  saveVersion: z.number().optional(),
  year: z.number(),
  turnNumber: z.number(),
  seasonIndex: z.number().min(0).max(3),
  rngSeed: z.number(),
  // Keyed by race, or by `bill:<id>` for a question before an assembly.
  campaignEfforts: z.record(z.string(), CampaignEffortSchema).default({}),
  failedQuestions: z.array(z.object({ name: z.string(), year: z.number() })).default([]),
  lastNpcVeto: z.object({ leaderId: z.string(), year: z.number() }).nullable().default(null),
  dictatorOverstayerId: z.string().nullable().default(null),
  voteResults: z.array(z.object({
    billId: z.string(),
    name: z.string(),
    assembly: z.enum(['centuries', 'tribes', 'plebs']).nullable(),
    advice: z.enum(['for', 'against', 'divided']),
    outcome: z.enum(['carried', 'rejected', 'vetoed']),
    playerSide: z.enum(['yes', 'no']).optional(),
    vetoedBy: z.string().optional(),
    count: z.any().optional(),
    senate: z.object({ support: z.number(), bar: z.number() }).optional(),
    changes: z.array(z.string()).default([]),
  })).default([]),
  rngDraws: z.record(z.string(), z.number()).default({}),
  activeEvent: EventInstanceSchema.nullable().default(null),
  pendingEvents: z.array(EventInstanceSchema).default([]),
  scheduledFollowUps: z.array(ScheduledFollowUpSchema).default([]),
  cases: z.array(OpenCaseSchema).default([]),
  caseWork: z.array(CaseWorkSchema).default([]),
  staff: z.array(StaffSchema).default([]),
  staffSearches: z.array(z.object({
    role: RoleSchema, candidates: z.array(StaffSchema), helped: z.array(z.string()).optional(),
  })).default([]),
  fides: z.number(),
  denarii: z.number(),
  crisisLevel: z.number().min(0).max(100),
  family: z.array(z.object({
    id: z.string(),
    name: z.string(),
    strain: z.number().optional(),
    strainCauses: StrainCausesSchema.optional(),
    behaviour: BehaviourSchema.optional(),
    illSeasons: z.number().optional(),
    warService: z.array(z.number()).optional(),
    personalAmbition: PersonalAmbitionSchema.nullable().optional(),
    ambitionLapsed: LapsedAmbitionSchema.optional(),
    loyalty: z.number().optional(),
    loyaltyCauses: z.array(z.object({ text: z.string(), amount: z.number(), turn: z.number() })).optional(),
    marriage: z.object({ clanId: z.string(), partnerId: z.string() }).optional(),
    // A plain string, and `inheritedTraits`, are the shape before the two lists
    // were merged; gameStore.loadGame converts it.
    traits: z.array(z.union([
      z.string(),
      HeldTraitSchema,
    ])).optional(),
    inheritedTraits: z.array(z.string()).optional(),
    officeId: z.string().nullable().optional(),
    officeSeasons: z.number().optional(),
    termActionsUsed: z.array(z.string()).optional(),
  })).min(1),
  bills: z.array(z.any()),
  clans: z.array(z.any()),
  commands: z.array(z.object({
    id: z.string(),
    holderId: z.string(),
    holderOwner: z.enum(['player', 'rome_rival']),
    grantedSeason: z.number(),
    expiresSeason: z.number(),
    extended: z.boolean().optional(),
    battlesWon: z.number(),
    battlesLost: z.number(),
    warChest: z.number(),
    posts: z.array(z.object({
      kind: z.enum(['military-tribune', 'prefect', 'legate']),
      personId: z.string(),
      name: z.string(),
      side: z.enum(['family', 'staff', 'leader']),
    })),
    petitions: z.array(z.object({
      id: z.string(),
      leaderId: z.string(),
      kind: z.enum(['military-tribune', 'prefect', 'legate']),
    })),
    refused: z.array(z.string()),
  })).default([]),
  obligations: z.array(z.object({
    id: z.string(),
    personId: z.string(),
    personName: z.string(),
    clanId: z.string(),
    direction: z.enum(['theyOwe', 'youOwe']),
    reason: z.string(),
    madeTurn: z.number(),
    madeYear: z.number(),
    madeSeasonIndex: z.number(),
    inherited: z.boolean().optional(),
    settled: z.object({ how: z.enum(['spent', 'cancelled']), turn: z.number() }).optional(),
  })).default([]),
  // Phase 4, Chunk P4-A — .default([]) ensures pre-P4-A saves load cleanly.
  secrets: z.array(z.any()).default([]),
  // Player-choice blackmail — .default([]) ensures pre-existing saves load cleanly.
  latentSecrets: z.array(z.any()).default([]),
  // .default([]) ensures save files created before this feature load cleanly.
  // July 2026 fixes, Chunk D — 'provincial' was missing from this enum even
  // though gameStore.recruitCityClient has set Client.type to 'provincial'
  // since provincial clients were introduced: SaveSchema.parse() throws on
  // any value outside the enum, so any save containing a recruited
  // provincial client (previously only possible via 4 Italy cities) was
  // silently treated as corrupted and failed to load entirely (see
  // LocalSaveProvider.load's try/catch). Chunk D adds provincial clients to
  // 10 more cities, making this far more likely to be hit.
  clients: z.array(z.object({
    id: z.string(),
    name: z.string(),
    type: z.enum(['muscle', 'publicSupport', 'votingSway', 'provincial']),
    acquiredTurn: z.number(),
    attention: z.number().optional(),
    isProvincialClient: z.boolean().optional(),
    provincialClientDefId: z.string().optional(),
    attendedSeasons: z.number().optional(),
    giftedOnTurn: z.number().optional(),
    wealthClass: z.enum(['first', 'second', 'third', 'fourth', 'fifth', 'unarmed']).optional(),
    tribe: z.enum(['city', 'country']).optional(),
  })).default([]),
  ownedAssets: z.array(z.object({
    definitionId: z.string(),
    currentTier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    assignedCharacterId: z.string().optional(),
    turnAcquired: z.number(),
  })).default([]),
  // The house and what it has been fitted with. Optional because the state
  // need not carry it: gameStore.loadGame starts from INITIAL_STATE.
  house: z.object({
    locationId: z.string(),
    shops: z.array(z.string().nullable()),
    turnAcquired: z.number(),
    furnishings: z.array(z.string()).default([]),
    storedFurnishings: z.array(z.string()).default([]),
    recentlyShown: z.array(z.string()).default([]),
    improvedShops: z.array(z.number()).default([]),
    roofLeaking: z.boolean().default(false),
    grain: z.number().default(0),
    spoils: z.array(z.object({
      id: z.string(),
      battleName: z.string(),
      wonBy: z.string(),
      turnNumber: z.number(),
    })).default([]),
  }).optional(),
  honouredDead: z.array(z.object({
    id: z.string(),
    name: z.string(),
    age: z.number().optional(),
    turnNumber: z.number(),
    rememberedDetail: z.string(),
  })).default([]),
  familyReputations: z.record(z.string(), z.number()).default({}),
  // portrait-fixes.md Chunk 6 — .default({}) ensures pre-Chunk-6 saves load
  // cleanly; a group (key `${lineage}-${gender}`) absent from this map reads
  // as a fresh cycle (portraitAssets.assignVariant's own convention).
  portraitVariantCycles: z.record(z.string(), z.array(z.number())).default({}),
  lifetimeDignitas: z.number(),
  grantedMilestoneTraits: z.array(z.string()).default([]),
  pendingTraitReports: z.array(z.string()).default([]),
  omensAnswered: z.array(z.string()).default([]),
  pendingAmbitionReports: z.array(z.string()).default([]),
  legacyObjectives: z.array(z.object({
    definitionId: z.string(),
    currentValue: z.number(),
    milestonesReached: z.array(z.number()),
  })).default([]),
  // Legacy shape (pre-P4-C saves) — kept optional so old saves still
  // validate; gameStore.loadGame migrates any entries here into `trials`
  // (mirrors the wars/P3-A per-element migration pattern).
  trialQueue: z.array(z.object({
    id: z.string(),
    accusedCharacterId: z.string(),
    accusingClanId: z.string(),
    charge: z.string(),
    defenseStrength: z.number(),
    prosecutionStrength: z.number(),
    turnsRemaining: z.number(),
    resolved: z.boolean(),
    outcome: z.string().optional(),
    actionsUsed: z.array(z.string()),
  })).default([]).optional(),
  // Phase 4, Chunk P4-C — the unified TrialState pipeline. .default([])
  // ensures pre-P4-C saves (which have trialQueue instead) load cleanly.
  trials: z.array(z.any()).default([]),
  // P2-A instrumentation — .default()s ensure pre-Phase-2 saves load cleanly.
  seasonStartedAt: z.number().default(() => Date.now()),
  actionsThisSeason: z.number().default(0),
  fidesSpentThisSeason: z.number().default(0),
  denariiSpentThisSeason: z.number().default(0),
  seasonStatsHistory: z.array(z.any()).default([]),
  // P2-C — rate-limits trainCharacter to once/season.
  trainedThisSeason: z.array(z.string()).default([]),
  // Set once the house acts on a bill; holds its midday to the Senate.
  senateActed: z.boolean().default(false),
  // The pater's day.
  seasonPlan: SeasonPlanSchema.default(EMPTY_SEASON_PLAN),
  lastSeasonPlan: SeasonPlanSchema.default(EMPTY_SEASON_PLAN),
  planNotices: z.record(z.string(), z.string()).default({}),
  summonses: z.array(SummonsSchema).default([]),
  // P2-F — Munificence. .default()s ensure pre-Phase-2-F saves load cleanly.
  endowments: z.array(z.string()).default([]),
  munificenceUsage: z.record(z.string(), z.object({
    lastUsedTurn: z.number().optional(),
    usesThisYear: z.number().optional(),
    totalUses: z.number().optional(),
  })).default({}),
  grandGamesVoteBonus: z.number().default(0),
  grandGamesBonusYearsUntilDecay: z.number().default(0),
  // Military Overhaul M9 — .default([]) ensures pre-M9 saves load cleanly.
  // M10 grew WarState.treaty's inner shape (stage/resolvedTurn/initiator on
  // TreatyState) and TREATY_TERMS-referencing termIds — still covered by
  // this z.any() element type, so no schema change was needed for that part.
  // `provinces` (which M10's treaty engine can now add Sicily entries to)
  // isn't listed in this schema at all and never was — like every other
  // unlisted GameState field, it passes through unvalidated: parse() here is
  // a validation gate only, its result is discarded (see load()/importSave()
  // below, which both return the original `parsed` object, not the parsed
  // schema value), so unlisted fields are never stripped.
  wars: z.array(z.any()).default([]),
  // July 2026 fixes, Chunk D — .default(null) ensures pre-Chunk-D saves load cleanly.
  activeCityEvent: z.object({
    defId: z.string(),
    cityId: z.string(),
  }).nullable().default(null),
  // Phase 3, Chunk P3-A — .default(null) ensures pre-P3-A saves load cleanly.
  // Widened by P3-D ('gens_ends') and P3-E ('republic_falls') — see
  // gameStore.ts's field comment; now matches models/epilogue.ts's full
  // EpilogueOutcome.
  pendingEpilogue: z.enum(['victory', 'exhaustion', 'humbled', 'republic_falls', 'gens_ends']).nullable().default(null),
  // Phase 3, Chunk P3-C — .default(null) ensures pre-P3-C saves load cleanly.
  pendingSuccession: z.any().nullable().default(null),
  // Campaign Map plan, Chunk C7 — .default()s ensure pre-C7 saves (every one
  // with no campaignLog/pendingEngagements key at all) load cleanly.
  campaignLog: z.any().nullable().default(null),
  armies: z.array(z.object({ setOut: z.boolean().optional() }).passthrough()).optional(),
  pendingEngagements: z.array(z.any()).default([]),
  regency: z.any().nullable().default(null),
  // Phase 3, Chunk P3-D — .default()s ensure pre-P3-D saves load cleanly;
  // loadGame's normalisation (gameStore.ts) backfills a real cadetBranch
  // for an in-progress legacy save (a missing one would silently disable
  // the extinction safety net otherwise).
  cadetBranch: z.any().nullable().default(null),
  cadetBranchUsed: z.boolean().default(false),
  legacyPenaltyMult: z.number().default(1),
  // Phase 3, Chunk P3-E — .default()s ensure pre-P3-E saves load cleanly.
  // A save from before these fields existed has no way to know its true
  // highest office/generation count — null/1 are honest "unknown" defaults,
  // not retroactively computed.
  highestOfficeEverHeld: z.any().nullable().default(null),
  paterfamiliasGenerations: z.number().default(1),
  gensFoundedYear: z.number().default(-264),
  runFinished: z.boolean().default(false),
  currentEpilogueRecord: z.any().nullable().default(null),
  // Phase 3, Chunk P3-F — .default(false) ensures pre-P3-F saves load cleanly.
  endlessMode: z.boolean().default(false),
  // Phase 5, Chunk P5-E — .default()s ensure pre-P5-E saves (every one of
  // which was Brutii) load cleanly. parse()'s result is discarded (see
  // load()/importSave() below), so these defaults only matter for
  // validation, not migration — gameStore.loadGame's `{...INITIAL_STATE,
  // ...savedState}` spread already backfills a missing key from
  // INITIAL_STATE's own 'brutii' defaults with no extra per-field logic
  // needed (unlike wars/trials, this is a plain top-level scalar, not a
  // nested shape change).
  gensId: z.enum(['brutii', 'sergii']).default('brutii'),
  familyRank: z.enum(['patrician', 'plebeian']).default('plebeian'),
  senateMove: z.object({
    debateId: z.string(),
    turn: z.number(),
    kind: z.enum(['cross', 'speak']),
    side: z.enum(['for', 'against']),
    speakerId: z.string().optional(),
    success: z.boolean().optional(),
  }).nullable().default(null),
  senate: z.object({
    status: z.enum(['member', 'struck', 'outside']),
    rank: z.enum(['junior', 'quaestorian', 'aedilician', 'praetorian', 'consular', 'censorian']),
    holderId: z.string().nullable(),
    nextReviewTurn: z.number(),
    scandal: z.string().nullable(),
    warning: z.object({ turn: z.number(), dignitas: z.number() }).nullable(),
  }).default(outsideSeat),
  gensSurname: z.string().default('Brutus'),
  gensName: z.string().default('Junia'),
  gensPlural: z.string().default('Junii'),
  // Phase 5, Chunk P5-G — .default() ensures pre-P5-G saves load cleanly.
  // Same discipline as gensId above: parse()'s result is discarded (see
  // load()/importSave() below), so this default only matters for
  // validation — gameStore.startGame/loadGame's own INITIAL_STATE spread
  // already backfills a missing key for an actual in-progress save.
  difficulty: z.enum(['clemens', 'aequus', 'ferox']).default('aequus'),
});

export interface SaveProvider {
  save(state: GameState): Promise<void>;
  load(): Promise<GameState | null>;
}

/** `attendants` is worked out from `staff` on every write to the store, so the
 *  save leaves it out. */
const withoutAttendants = (family: GameState['family']) => family.map(({ attendants: _, ...c }) => c);

export class LocalSaveProvider implements SaveProvider {
  async save(state: GameState): Promise<void> {
    // Strip UI-only fields that should never persist across sessions.
    // agendaVisible / uiNavRequest are transient modal state.
    // Military Overhaul M5: a battle in progress does not survive an app
    // restart (re-enter/re-launch instead) — activeEvent used to get the
    // same treatment, but Phase 5, Chunk P5-I stopped stripping it: it's a
    // real GameState field (EventModal renders off it directly), and unlike
    // a battle, a single random event has no meaningful "session" to lose —
    // keeping it means a background-save/app-kill while an event modal is
    // showing no longer silently discards that event on restart (the gap
    // this chunk's premium-hygiene audit found; pendingSuccession/in-session
    // trials/pendingBirthNaming were already safe, being real fields too).
    const {
      agendaVisible: _av,
      uiNavRequest:  _unr,
      activeBattle:      _ab,
      activeBattleSetup: _abs,
      activeBattleBridgeCtx: _abbc,
      selectedTrialId: _sti,
      sectionRequest: _sr,
      sheetRequest: _shr,
      curiaBillTargetRequest: _cbtr,
      voteCountPending: _vcp,
      ...persistedState
    } = state as any;
    const json = JSON.stringify({
      ...persistedState, family: withoutAttendants(state.family), saveVersion: CURRENT_SAVE_VERSION,
    });
    await AsyncStorage.setItem(SAVE_KEY, json);
  }

  async load(): Promise<GameState | null> {
    try {
      const raw = await AsyncStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return parseSave(raw);
    } catch (e) {
      if (e instanceof IncompatibleSaveError) throw e;
      console.warn('Save load failed or corrupted:', e);
      return null;
    }
  }
}

/**
 * Lightweight check — reads just the key without deserialising the save.
 * Used by StartMenuScreen to conditionally show the Continue button.
 */
export async function hasSave(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(SAVE_KEY);
    return raw !== null;
  } catch {
    return false;
  }
}

export async function exportSave(state: GameState): Promise<void> {
  try {
    const json = JSON.stringify(
      { ...state, family: withoutAttendants(state.family), saveVersion: CURRENT_SAVE_VERSION }, null, 2,
    );
    const filename = `rome-save-${Date.now()}.json`;
    const uri = FileSystem.documentDirectory + filename;
    await FileSystem.writeAsStringAsync(uri, json, { encoding: FileSystem.EncodingType.UTF8 });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    }
  } catch (e) {
    console.error('Export failed:', e);
  }
}

export async function importSave(): Promise<GameState | null> {
  try {
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/json' });
    if (result.canceled) return null;

    const uri = result.assets[0].uri;
    const raw = await FileSystem.readAsStringAsync(uri);
    return parseSave(raw);
  } catch (e) {
    if (e instanceof IncompatibleSaveError) throw e;
    console.error('Import failed:', e);
    return null;
  }
}

export const saveProvider = new LocalSaveProvider();
