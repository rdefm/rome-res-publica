import { changeLoyaltyOf, changeRegard, convertFamilyLoyalty } from '../engine/loyaltyEngine';
import { assignAmbitions, assignStaffAmbitions, convertAmbitions } from '../engine/personalAmbitionEngine';
import { actedFor, feelsAbout } from '../engine/ambitionActEngine';
import { effectiveSkill } from '../engine/skillEngine';
import { convertClanTraits, convertFamilyTraits, heldTraits, traitIds } from '../engine/traitEngine';
import { deriveRng, newRunSeed, type RngFn } from '../utils/seededRng';
import { refusalOf } from '../engine/requestEngine';
import { leavesTheHouse, marriageCandidates, marry, proposedPartner } from '../engine/marriageEngine';
import { create } from 'zustand';
import type { Character, PendingSuccession, Regency, CadetBranch } from '../models/character';
import type { Request } from '../models/request';
import type { Bill, ActiveLaw } from '../models/bill';
import { migrateLawIds } from '../engine/lawEngine';
import type { Clan } from '../models/clan';
import type { OfficeId, ElectionRival } from '../models/office';
import type { Client, ClientType } from '../models/client';
import type { EventInstance, ScheduledFollowUp, OpenCase, CaseWork } from '../models/event';
import type { HouseholdRoleId, Staff, StaffSearch } from '../models/staff';
import { assignStaff, hireStaff, roleNoun, searchStaff, staffRole } from '../engine/staffEngine';
import { giveGift, grantLeave } from '../engine/staffCare';
import { promoteClient } from '../engine/staffPromote';
import { attendFamily } from '../engine/staffAssign';
import type { ChoiceView } from '../engine/cardRunner';
import type { OwnedAsset } from '../models/asset';
import type { OwnedHouse, BusinessType, HonouredDead } from '../models/house';
import type { ActiveAmbition } from '../models/ambition';
import type { LegacyObjective } from '../models/legacyObjective';
import type { PatronTier } from '../models/patronLadder';
import type { TrialState, TrialApproach, ChargeId, ChargeSource } from '../models/trial';
import type { Secret, PendingSecretDemand, LatentSecret } from '../models/secret';
import type { CityState, GovernorPolicy, CampaignState, OfficerVolunteerState } from '../models/city';
import { getRelationshipTier } from '../models/city';
import type { TroopUnit } from '../models/troop';
import type { SenateResponseState } from '../engine/senateResponseEngine';
import type { CrisisState, CrisisTrackId } from '../models/crisis';
import type { OfficeActionTargetContext } from '../engine/officeActionEngine';
// ── Phase 1 (P1-A) ────────────────────────────────────────────────────────────
import type { StartId, GensId, FamilyRank, DifficultyId } from '../models/gameStart';
import type { AgendaTarget, SheetRef, TabSection } from '../models/agenda';
import type { SeasonLedger } from '../models/ledger';
import type { SenateMove, SenateMoveChoice, SenateSeat } from '../models/senate';
import { MAMERTINE_SUMMONS_ID } from '../data/senateDebate';
import { makeSenateMove } from '../engine/senateDebateEngine';
import { outsideSeat } from '../engine/censorEngine';
import { calcLevyCost } from '../engine/troopEngine';
import {
  campaignSeasonCost, concludeCampaign, houseCampaignOpen, resolveCampaignSeason, victoryGrade, type CampaignAllocation,
} from '../engine/campaignEngine';
import {
  calcConsularArmyStrength,
  calcConsularArmyArrivalTurn,
} from '../engine/senateResponseEngine';
import {
  generateRivals,
} from '../engine/electionEngine';
import { bribe, callFavour, clearEffort, nameOmen, speak } from '../engine/campaignMovesEngine';
import {
  answerOmen, campaignGoers, candidacyPutOff, engagementSides, omenAnswered, omenFor, omenHeeded, omenKey,
  omenParties, receiveOmen, settingOut,
} from '../engine/omenEngine';
import type { OmenAction, OmenAnswer, PendingOmen } from '../models/omen';
import type { CampaignEfforts, ContestId, QuestionResult, SpeechTarget, VoteBlockId } from '../models/vote';
import { applyVetoRegard } from '../engine/vetoEngine';
import { MAMERTINE_QUESTION_ID } from '../data/senateDebate';
import { assemblyOf, billOfContest, failedThisYear, playerIsTribune, sideFixed, sideOf, vetoQuestion, wasVoted } from '../engine/assemblyEngine';
import { STARTING_FAMILY } from '../data/startingFamily';
import { STARTING_CLANS } from '../data/startingClans';
import type { Obligation } from '../models/relationship';
import { STARTING_BILLS } from '../data/billTemplates';
import { buildInitialCityStates, getCityDefinition } from '../data/cityDefinitions';
import type { TheatreState, RegionId } from '../models/theatre';
import { REGIONS } from '../data/theatreMap';
import type { Army } from '../models/army';
import { combine as engineCombineArmies, divide as engineDivideArmy, armyPowerOf } from '../engine/armyEngine';
import {
  applyBattleMomentum, computeSicilyControl, computeArmyBalance, computeWearinessGap, computeWarScore,
} from '../engine/warStanding';
import type { MusterTier } from '../engine/musterEngine';
import { quoteMuster, rollMusteredUnit, nextLegionName } from '../engine/musterEngine';
import { getRegion, getRegionRelationship } from '../engine/theatreEngine';
import { buildMovementOrder } from '../engine/movementEngine';
import type { CampaignLog, CampaignLogEntry, Engagement } from '../models/campaignLog';
import { resolveEngagement, applyPostBattleContinuation } from '../engine/campaignResolver';
import { profileForCarthageArmy } from '../engine/campaignAi';
import {
  armyUnitToBattleUnit, applyArmyBattleOutcome, applyCommanderFate, armyUnitToTroop,
} from '../engine/battle/armyBattleBridge';
import type { Command, OfficerPostKind } from '../models/command';
import { spendWarChest, houseChest, recordService } from '../engine/commandEngine';
import { nameDictator, sittingDictator, syncDictatorPower, syncRefusal } from '../engine/dictatorEngine';
import { findOfficer, petitionForPost, petitionOpen, appointFamily, answerPetition, canServeInRanks, syncStaffPosts } from '../engine/officerEngine';
import { trainingOptions } from '../engine/characterViewEngine';
import { processSeason, buildTriumphBill } from '../engine/turnSequencer';
import { grantMilestoneTraits, incrementLegacy, initLegacyObjectives } from '../engine/legacyEngine';
import { LEGACY_DEFINITIONS } from '../data/legacyDefinitions';
import { adjustReputation, computeReputationDelta } from '../engine/reputationEngine';
import {
  attemptGather,
  isDeterred,
  computeLeverageBillSupportDelta,
  computeBurnVoteLoss,
  payOffCost,
  attemptDiscredit,
  resolveSecretDemand,
  mapSecretTypeToTrialCharge,
  resolveClaudiusDefiance,
} from '../engine/secretEngine';
import {
  canFileProsecution,
  buildTrialState,
  convertLegacyTrial,
  computeTotalPrepStrength,
  gatherEvidenceCost,
  applyGatherEvidence,
  applyPresentSecretEvidence,
  applySecureWitness,
  applyPrepareOration,
  applyInvokeAncestors,
  applyBribeJurors,
  applyBribePraetor,
  applyIntimidateWitness,
  findOpponentLeader,
  resolveTrialOutcome,
} from '../engine/trialEngine';
import {
  evaluateBeatResponse,
  pickBestResponse,
  applyBeatOutcome,
  getTrialBeat,
  computeNpcPerformance,
} from '../engine/trialBeatEngine';
import { TRIAL_CHARGE_DEFS } from '../data/trialCharges';
import { CLIENT_NAMES } from '../data/clientNames';
import { SECRET_CLASS_BY_TYPE } from '../data/secretDefinitions';
import { CLAUDIUS_ARC_SECRET_ID, buildClaudiusStartingSecret } from '../data/claudiusArc';
import { FORMER_EVENTS } from '../data/codeEvents';
import {
  resolveAmbassadorAction as engineResolveAmbassadorAction,
  type AmbassadorActionId,
  buildIncorporationBill,
  buildDeclareWarBill,
  getForeignWarTargetEnemyId,
  buildAmbassadorPostingBill,
  resolveCityEventEffect,
  getEventsForContext,
  pickCityEvent,
} from '../engine/cityEngine';
import { getHouseLocationDefinition } from '../data/houseLocations';
import { getFurnishingDefinition } from '../data/houseFurnishings';
import { getAncestorArgumentBonus, getClientLimit, awardSpoils, earnsSpoils, putAway, bringOut, dismiss, lacksMask } from '../engine/houseEngine';
import { canGiveGrain } from '../engine/clientEngine';
import { getCityClientDef } from '../data/cityClients';
import { BALANCE } from '../data/balance';
import { calcTrainingCost } from '../engine/resourceEngine';
import type { SeasonStats } from '../models/telemetry';
// P2-F — Munificence
import { getMunificenceAct } from '../data/munificence';
import {
  checkMunificenceRequirements,
  getMunificenceCost,
  getMunificenceEffects,
} from '../engine/munificenceEngine';
import { applyTrackDelta } from '../engine/crisisEngine';
import { isCityEvent } from '../engine/cityEventTokens';
import { injectNoticeEvent } from '../engine/eventEngine';
// Military Overhaul M4 — battle bridge
import type { BattleState, BattleSide, BattleOutcome } from '../models/battle';
import {
  applyBattleOutcome,
  resolveRansomChoice,
  type BattleBridgeContext,
} from '../engine/battle/musterEngine';
// Military Overhaul M5 — battle session (deployment, orders, break decisions)
import type {
  Deployment, SideOrders, LaneId, LaneAssignment, TerrainMod, BattleUnit, UnitClass, Veterancy,
} from '../models/battle';
import {
  initBattle, submitOrders, submitBreakDecision, drawStratagemHand,
  type DeploySideInput,
} from '../engine/battle/battleEngine';
import { musterArmy, battleCaptains } from '../engine/battle/musterEngine';
// Military Overhaul M7 — enemy general AI (sandbox deployment only; per-round
// orders/break decisions are computed in BattleScreen.tsx, which already
// owns the live battleState and the store's thin submit* wrappers).
import { chooseDeployment } from '../engine/battle/battleAi';
import { ENEMY_GENERAL_LIST, ENEMY_GENERALS } from '../data/enemyGenerals';
import { makeSeededRng } from '../utils/seededRng';
// Military Overhaul M11 — sandbox army builder (DebugPanel). Both sides go
// through battleAi.chooseDeployment (i.e. every side is a "stock profile"
// per the plan's army-builder spec) — the player can still hand-edit the
// result on DeploymentBoard before committing, same as every other sandbox
// entry point. The headless harness (battleSim.ts's simulateBattles) is
// called directly by DebugPanel — a pure function, no store involvement.
// Military Overhaul M9 — war score & set-piece scheduling
import type { WarState } from '../models/war';
import type { AncestorRecord, EpilogueOutcome } from '../models/epilogue';
import { applyTreatyEffects, buildTreatyBill, getDesperationTier, phaseForYear, type TreatySide } from '../engine/warEngine';
import { generateCadet } from '../engine/inheritanceEngine';
import { caseWorkOn, findOption, middayHeld, questionClosed, senateClosed, summonsFor, reconcilePlan } from '../engine/dayEngine';
import { ATTENDANCE_OPTIONS } from '../data/dayBlocks';
import { planBonus } from '../engine/campEngine';
import { EMPTY_SEASON_PLAN } from '../data/dayBlocks';
import type { BlockChoice, BlockId, PlanNotices, SeasonPlan, Summons } from '../models/day';
import { genderForCharacter, genderForLeader } from '../engine/portraitEngine';
import { portraitAssets } from '../utils/portraitAssets';
// Phase 5, Chunk P5-F — Achievements ("Laurels"). evaluateAchievements is
// pure (no AsyncStorage), safe to import eagerly; achievementStore is
// required lazily inside endSeason, same idiom as ancestorStore/saveLoad
// just below it — a top-level import would pull in AsyncStorage's native
// module at gameStore.ts load time, breaking every test file that imports
// gameStore.ts without first mocking @react-native-async-storage/async-storage.
import { evaluateAchievements } from '../engine/achievementEngine';
import { MONEY } from '../data/terms';
import { familyHolds } from '../engine/officeTerms';

export interface LogEntry {
  id: string;
  turn: string;
  text: string;
  type: 'good' | 'bad' | 'neutral';
}

/** Campaign Map plan, Chunk C8 — stamped on activeBattleSetup/
 *  activeBattleBridgeCtx when a battle was launched from
 *  takeTheFieldForEngagement (a real campaign engagement), instead of
 *  BattleBridgeContext (the sandbox/M9-set-piece shape). Distinguished
 *  structurally (its own `engagementId` field) rather than a nominal `kind`
 *  tag, so BattleBridgeContext itself never needed touching. */
export interface CampaignBattleBridgeContext {
  engagementId: string;
  regionId: RegionId;
  romeArmyId: string;
  enemyArmyId: string;
  /** Whether the Rome-side army was the campaign engagement's `attackerArmyId`
   *  (vs. `defenderArmyId`) — battleEngine always deploys the Rome-side army
   *  into the UI-attacker slot regardless (DeploymentBoard only lets the
   *  player edit that slot), so this is the only way to map the battle's
   *  own attacker/defender victor back onto which CAMPAIGN side actually
   *  advances into the region. */
  romeIsCampaignAttacker: boolean;
  /** Did the enemy (Carthage) side field elephants at deployment? Same M8
   *  convention as BattleBridgeContext.enemyFieldedElephants — captured here
   *  since the enemy Army itself may no longer exist by the time the battle
   *  resolves (arbitrarily many rounds later). */
  enemyFieldedElephants: boolean;
  turnNumber: number;
  /** Strength a surprised side deployed without, by unit id. Handed back once
   *  the battle is over: surprise lasts only the fight. */
  surpriseHeld: Record<string, number>;
}

export interface GameState {
  // Time
  year: number;
  turnNumber: number;
  seasonIndex: number; // 0=Spring 1=Summer 2=Autumn 3=Winter

  // Resources
  fides: number;
  denarii: number;
  imperium: number;

  // Faction standings (-100 to +100)
  popularesRel: number;
  optimatesRel: number;

  // Rome-level stats
  rome: {
    stability: number;
    plebs: number;
    treasury: number;
  };

  // Crisis
  crisisLevel: number;         // legacy scalar — kept in sync with four-track average each season
  crisis: CrisisState;         // four-track model (Chunk 2A+)

  // Flags — general boolean/numeric flag store used by effect strings and gate checks
  flags: Record<string, boolean | number>;

  // Family (Domus)
  family: Character[];
  selectedCharacterId: string;
  /** P2-C: character IDs already trained this season (rate-limits trainCharacter to once/season). Reset in endSeason. */
  trainedThisSeason: string[];
  /** The pater's four blocks this season, pre-filled from the last one. */
  seasonPlan: SeasonPlan;
  /** The plan as last carried out, to mark unchanged blocks. */
  lastSeasonPlan: SeasonPlan;
  /** Blocks whose pre-filled choice had to be cleared, and why. */
  planNotices: PlanNotices;
  /** What has taken a block of this season, at most one to a block. */
  summonses: Summons[];

  // ── Phase 3, Chunk P3-C — Succession & Regency ──────────────────────────
  /** Set when the paterfamilias dies (natural or battle) — see
   *  inheritanceEngine.detectPaterfamiliasDeath. Drives the scripted
   *  succession-*.json sequence; cleared by succeedPaterfamilias. */
  pendingSuccession: PendingSuccession | null;
  /** Set by succeedPaterfamilias when the confirmed heir is a minor. */
  regency: Regency | null;

  // ── Phase 3, Chunk P3-D — Cadet Branch ───────────────────────────────────
  /** Generated once at run start (gameStore.startGame) — see
   *  models/character.ts's CadetBranch doc comment. Never null after a run
   *  has started; old saves are lazily backfilled on load. */
  cadetBranch: CadetBranch | null;
  /** True once continueAsCadet has fired — extinction offers no second
   *  continuation (see inheritanceEngine's detectPaterfamiliasDeath caller
   *  in turnSequencer.ts/musterEngine.ts). */
  cadetBranchUsed: boolean;
  /** 1 normally; BALANCE.cadet.legacyPenaltyMult (0.5) once a cadet
   *  continuation has occurred. Read by epilogueEngine.ts (P3-E). */
  legacyPenaltyMult: number;

  // ── Phase 3, Chunk P3-E — cross-generation tracking ──────────────────────
  // heldOffices is cleared on every succession (a fresh
  // cursus per P3-C/D's applySuccession/promoteCadetToParterfamilias — this
  // codebase tracks "the player's" career at the GameState level, not per-
  // Character), so the epilogue's "highest office ever held in the family"
  // and "how many generations" need their own persistent fields, updated
  // right before that clearing happens each succession.
  /** OfficeId of the single highest-prestige office any paterfamilias this
   *  run has held, across all generations. Null if none ever held one. */
  highestOfficeEverHeld: string | null;
  /** Count of paterfamilias this run has had, including the starting one
   *  (so this starts at 1, not 0). */
  paterfamiliasGenerations: number;
  /** GameState.year at run start (startGame) — always -264 today (no
   *  alternate starts exist), stored rather than assumed so a future start
   *  variant doesn't need epilogueEngine.ts touched. */
  gensFoundedYear: number;
  /** Set true once an epilogue has fired (E1) — App.tsx routes a finished
   *  save back to the start menu / Hall rather than a dead board on
   *  reopen, unless Endless mode (P3-F) un-finishes it. */
  runFinished: boolean;
  /** The record built the moment runFinished flips true — plain JSON data
   *  (not transient UI-only state like activeBattle/activeEvent), so it is
   *  NOT stripped before save; EpilogueScreen reads it directly rather than
   *  re-deriving or re-fetching from the Hall's cross-run storage. */
  currentEpilogueRecord: AncestorRecord | null;
  /** Phase 3, Chunk P3-F — set true only via enterEndlessMode (a Victory
   *  epilogue's "Continue in Endless Mode" button). Read by turnSequencer.ts
   *  (skips the Crisis-100 hard terminal), warEngine.ts's processWarSeason
   *  (no-ops any 'major'-scale war — moot today since the only major war is
   *  already inactive/terminalOutcome-set by the time Endless is reachable,
   *  but guards a future authored war from scoring silently), and
   *  agendaEngine.ts's #20/#21 (same reasoning). Never read by succession,
   *  the cadet branch, or Hall of Ancestors — those keep functioning
   *  normally, per the plan's "a family can still die out in Endless"
   *  design call. */
  endlessMode: boolean;

  // Senate (Curia)
  bills: Bill[];
  _expandedBill: string | null;
  /** Curia Tab Redesign, Chunk C3, Delta 6 — widened to include 'filibuster'
   *  so FILIBUSTER gets the same tap-to-confirm expand step as the other
   *  two verbs (previously fired filibusterBill on a single tap). */
  _expandedType: 'vote' | 'speech' | 'filibuster' | null;
  /** Monotonic sequence for auto-generated bill ids (turnSequencer.nextBillId). Lives in state, not a module
   *  singleton, so it survives being duplicated across Metro's per-route lazy web bundles. */
  billIdSeq: number;
  /** Run seed, set at startGame. Season-end rolls derive from it (utils/seededRng.deriveRng). */
  rngSeed: number;
  /** How many times each chance action has rolled this season, so a repeat rolls afresh. */
  rngDraws: Record<string, number>;

  // Forum
  clans: Clan[];
  /** Favours owed and owing, settled ones included. */
  obligations: Obligation[];
  expandedClanId: string | null;
  selectedLeaderId: string | null;
  /** portrait-fixes.md Chunk 6 — tracks which portrait archetype variants
   *  have been handed out in the current no-repeat cycle, per lineage+gender
   *  group (key `${lineage}-${gender}`, e.g. 'cornelii-m'). Consumed by
   *  engine/portraitEngine.ts's assignPortraitVariant at every character/
   *  leader creation point (startGame, confirmBirthNaming, remarriage,
   *  leader succession) — once a group's list reaches that group's variant
   *  count, the next assignment resets it to a fresh cycle. Absent groups
   *  read as an empty (fresh) cycle. */
  portraitVariantCycles: Record<string, number[]>;

  // ── Phase 4, Chunk P4-A — Secrets ──────────────────────────────────────────
  // Single array (plan's recommendation) filtered by `holder` for the two
  // views — deterrence checks (P4-B) are a two-way scan either way.
  secrets: Secret[];
  // ── Player-choice blackmail — compromising facts nobody holds yet ─────────
  // Planted by resourceEngine's `createLatentSecret:` token (see
  // the compromise-*.json packages); promoted into an ordinary Secret by
  // secretEngine.latentSecretDiscoveryTick (turnSequencer step 9b). See
  // models/secret.ts's LatentSecret doc comment.
  latentSecrets: LatentSecret[];
  // ── Phase 4, Chunk P4-B — pending NPC demand ───────────────────────────────
  // See models/secret.ts's PendingSecretDemand doc comment.
  pendingSecretDemand: PendingSecretDemand | null;
  // ── Phase 4, Chunk P4-G — the Claudius arc's "Play for time" counter ──────
  // Non-null exactly while a deferred demand is counting down (set by
  // evt-claud-01's 'wait' choice); turnSequencer.ts step 9b decrements it
  // each season and auto-resolves to defiance at 0, or cancels it outright
  // if deterrence kicks in first. null the rest of the time.
  claudiusPatience: number | null;

  // Cursus Honorum
  heldOffices: OfficeId[];
  campaigning: OfficeId | null;
  campaigningCharacterId: string | null;
  campaignVotes: Record<string, 'for' | 'against' | 'neutral'>;
  electionRivals: ElectionRival[];
  pendingAmbitionScopes: ('family' | 'character')[];

  // Clientela Network
  clients: Client[];

  // Assets (Feature 1) — now only ever holds the 4 assets relocated to
  // Provinciae → Latium (vineyard/gladiator_school/urban_insulae/baths).
  // The player's own residence lives in `house` below (Family House rework).
  ownedAssets: OwnedAsset[];

  // Family House (replaces Patrimonium-as-a-personal-asset-catalog). Never
  // null in practice — a starter house is granted at game start (see
  // INITIAL_STATE below) so the player is never "homeless."
  house: OwnedHouse;
  /** The pater's move in the Senate's debate, once made. */
  senateMove: SenateMove | null;
  /** The house has acted on a bill this season, so its midday stays spent on
   *  attending. */
  senateActed: boolean;
  /** The paterfamilias's place on the Senate roll. */
  senate: SenateSeat;
  /** The family's curule dead, oldest first — the ancestor masks in the alae. */
  honouredDead: HonouredDead[];

  // Ambitions (Feature 3)
  ambitions: ActiveAmbition[];

  // Legacy Objectives (Feature 4)
  legacyObjectives: LegacyObjective[];
  /** `objectiveId:threshold` of each milestone whose trait has been given. */
  grantedMilestoneTraits: string[];
  /** Traits gained or lost by event choices, and the warnings and traits from
   *  omens answered, since the last season's ledger. */
  pendingTraitReports: string[];
  /** What this season's omens have already done (`omenKey:what`), so that
   *  trying again does not do it twice. */
  omensAnswered: string[];
  /** The omen awaiting the player's answer. Not saved: trying again brings the
   *  same one back. */
  pendingOmen: PendingOmen | null;
  /** What events have shown of people's ambitions, for the season report. */
  pendingAmbitionReports: string[];

  // Patron Ladder (Feature 7)
  patronTier: PatronTier;
  lifetimeDignitas: number;

  // Trials (Feature 6, reworked Phase 4, Chunk P4-C — "one pipeline, two seats")
  trials: TrialState[];
  /** Phase 4, Chunk P4-D — transient UI field, same pattern as
   *  selectedCharacterId/uiNavRequest: set by an agenda deep-link
   *  (target.trialId) or TrialBanner's own "open the Basilica" button (via
   *  selectTrialForBasilica directly — Curia Tab Redesign, Chunk C4).
   *  RomaScreen watches it to open the Basilica sheet in place, then
   *  clears it. Excluded from persistence (see saveLoad.ts's transient list).
   *  Chunk C4 also retired the sibling basilicaReturnTab field — trials now
   *  live in Curia, where every deep-link already lands, so there is
   *  nothing left to un-strand (Finding 13). */
  selectedTrialId: string | null;
  /** Transient deep-link: which section of Domus or Roma to open. Read and
   *  cleared by that screen. */
  sectionRequest: TabSection | null;
  /** Transient deep-link: which Domus sheet to open. Same pattern. */
  sheetRequest: SheetRef | null;
  /** Transient deep-link: the bill to scroll to and highlight in Roma's Senate
   *  section. Set by App.tsx, read and cleared by ActiveBills. Excluded from
   *  persistence. */
  curiaBillTargetRequest: string | null;

  // Faction Reputation (Feature 2)
  familyReputations: Record<string, number>;

  // Legislation
  activeLaws: ActiveLaw[];
  passedBills: { id: string; name: string; passedOnTurn: number }[];

  // Event queue
  pendingEvents: EventInstance[];
  activeEvent: EventInstance | null;
  /** Package follow-up cards waiting for their season. */
  scheduledFollowUps: ScheduledFollowUp[];
  /** Law cases taken and not yet heard. */
  cases: OpenCase[];
  /** Blocks of this season spent on them. */
  caseWork: CaseWork[];
  /** The household's staff, one to a role. */
  staff: Staff[];
  /** Candidates a search has turned up, gone at the season's end. */
  staffSearches: StaffSearch[];

  // July 2026 fixes, Chunk D — governor/ambassador city event (a package with
  // that trigger in data/packages/). Kept separate from pendingEvents/activeEvent above since
  // its effects are a distinct grammar (city-scoped, not player-resource
  // ones) with their own resolution path — see cityEngine.rollCityEventTick /
  // resolveCityEventEffect and CityEventModal.tsx. Single slot, not a queue: only
  // one can be active at a time (rollCityEventTick no-ops while this is set).
  activeCityEvent: { defId: string; cityId: string } | null;

  // Birth naming queue
  pendingBirthNaming: {
    suggestedName: string;
    role: 'son' | 'daughter';
    inheritedTraits: string[];
    baseSkills: { rhetoric: number; martial: number; intrigus: number };
    // Child growth curve (2026-07) — the two parents, carried through to
    // confirmBirthNaming so the new Character gets Character.parentIds set.
    parentIds: [string, string];
  } | null;

  // Log
  log: LogEntry[];
  cursusLog: LogEntry[];

  // UI
  seasonOverlayVisible: boolean;
  /** The last season's votes are still being counted on screen. Not persisted. */
  voteCountPending: boolean;
  seasonOverlayEvents: string[];

  // ── Provinciae ──────────────────────────────────────────────────────────
  cities: CityState[];
  lifetimeImperium: number;

  // ── Campaign Map plan, Chunk C1 — theatre (controllers/contested only; ──
  // the static Region/Edge data stays in data/theatreMap.ts). Unread by any
  // engine yet — C2+ builds armies/movement/AI on top of this.
  theatre: TheatreState;

  // ── Campaign Map plan, Chunk C2 — armies. A new, parallel model to the
  // existing Character.raisedLegions/veterans (TroopUnit) personal-legion
  // system — NOT a replacement (see models/army.ts's header comment for the
  // full reasoning). No movement yet (C5); no muster (C3) — armies exist
  // here only via debug spawn/combine/divide.
  armies: Army[];

  // The consuls' commands, one each while Rome is at war (commandEngine).
  commands: Command[];

  // ── Campaign Map plan, Chunk C7 — turn-end campaign resolution. Written
  // by turnSequencer's new step (6c) every season; campaignLog is the
  // Provinciae tab's playback source (MapView's playback mode replays it,
  // never recomputes). pendingEngagements accumulates any battle involving
  // a player-manageable army that the resolver deferred (see
  // campaignResolver.ts's header comment on why C7 exposes a temporary
  // abstract-only resolution path rather than leaving these genuinely
  // stuck until C8's tactical battle bridge exists).
  campaignLog: CampaignLog | null;
  pendingEngagements: Engagement[];

  // ── Military (Chunk M) ──────────────────────────────────────────────────
  senateResponse: SenateResponseState | null;

  // ── Military Overhaul M9 — war score & set-piece scheduling ─────────────
  // An array (not a single `war`) — a deliberate scope decision to support
  // multiple concurrent wars as more regions are added later. Persisted
  // (survives save/load); each war starts/ends via the debug actions below
  // until Phase 3A supplies a real trigger — see warEngine.ts's header
  // comment for the full reconciliation.
  wars: WarState[];

  // ── Phase 3, Chunk P3-A/P3-D — epilogue signal ───────────────────────────
  /** Set by warEngine.processWarSeason (statePatch.pendingEpilogue) when a
   *  'major'-scale war concludes (P3-A — 'victory'/'exhaustion'/'humbled'),
   *  by the extinction path (P3-D — 'gens_ends'), or by the Crisis-100
   *  hard terminal (P3-E — 'republic_falls'). Consumed exactly once by
   *  gameStore.endSeason's epilogue-detection block, which builds the
   *  AncestorRecord and sets runFinished — see that block's comment.
   *  Typed via models/epilogue.ts's EpilogueOutcome (the P3-A/D inline
   *  unions this replaced are gone now that P3-E's full type exists). */
  pendingEpilogue: EpilogueOutcome | null;

  // ── Military Overhaul M5 — battle session state ─────────────────────────
  // Transient UI/session state — stripped before save (saveLoad.ts), same
  // treatment as activeEvent. Deployment is staged client-side (local
  // component state in DeploymentBoard, seeded from activeBattleSetup) —
  // battleEngine.initBattle only runs once "Give Battle" commits it, which
  // is when activeBattle actually appears.
  activeBattleSetup: {
    attackerInput: DeploySideInput;
    defenderInput: DeploySideInput;
    terrain: TerrainMod;
    seed: number;
    bridgeCtx: BattleBridgeContext | CampaignBattleBridgeContext;
  } | null;
  activeBattle: BattleState | null;
  /** Carried over from activeBattleSetup.bridgeCtx at commitDeployment time
   *  (activeBattleSetup itself is cleared once the battle starts) — needed
   *  by returnFromBattle to call resolveBattleOutcome (M4) once the battle
   *  finishes, arbitrarily many rounds later. Campaign Map plan, Chunk C8 —
   *  widened to a union: a battle launched from takeTheFieldForEngagement
   *  carries a CampaignBattleBridgeContext instead (distinguished by its
   *  `engagementId` field, which BattleBridgeContext never has — see
   *  returnFromBattle's own branch). */
  activeBattleBridgeCtx: BattleBridgeContext | CampaignBattleBridgeContext | null;

  // ── Canvassing ──────────────────────────────────────────────────────────
  /** What has been done for each race before its count (campaignMovesEngine). */
  campaignEfforts: CampaignEfforts;
  /** Questions that fell this year, by name. They wait for the next. */
  failedQuestions: { name: string; year: number }[];
  /** The last veto an enemy had a Tribune use: it bars another that year. */
  lastNpcVeto: { leaderId: string; year: number } | null;
  /** What the assemblies (or a veto) settled at the last season end. */
  voteResults: QuestionResult[];

  // ── NPC Co-Consul (Chunk 1B) ─────────────────────────────────────────────
  npcConsul: {
    leaderId: string | null;
    clanId: string | null;
    factionBias: 'optimates' | 'populares' | 'neutral' | null;
    antagonismLevel: 0 | 1 | 2 | 3;
    seasonsServed: number;
  } | null;

  // ── Tribune of the Plebs — parallel path (Chunk 1B) ─────────────────────
  /** characterId of the family member currently holding Tribune, or null. */
  tribuneHolder: string | null;
  /** True while tribuneHolder is set — grants trial immunity (sacrosanctity). */
  tribuneImmunity: boolean;
  /** Seasons served in the current Tribune term (max 4). */
  tribuneSeasonsServed: number;
  /**
   * Tracks veto hostility debt per clan.
   * Incremented each time the Tribune vetoes a bill sponsored by that clan.
   * When a clan's debt ≥ 20, turnSequencer fires evt-tribune-veto-retaliation.
   */
  tribuneHostilityDebt: Record<string, number>;

  // ── Consul authority / NPC Tribune (Chunk 1B) ────────────────────────────
  /** True when invoke-consular-authority action is active. Caps Senate Response at censure. */
  consulAuthorityActive: boolean;
  /** Seasons remaining on the consular authority window (starts at 2, decrements each season). */
  consulAuthoritySeasonsRemaining: number;
  /** True if the NPC opposition tribune is still active this term. Cleared by depose-fellow-tribune. */
  npcTribuneActive: boolean;

  // ── Computed flags — recomputed by recomputeComputedFlags after every action (Chunk 1B) ─
  /** True if any city currently has an active CampaignState. */
  activeCampaignExists: boolean;
  /** True if any family member has raisedLegions.length > 0 or veterans.length > 0. */
  familyHasTroops: boolean;
  /** True if any city has infrastructureRating ≥ 30. */
  anyCityHasRoads: boolean;
  /** True if any bill with id starting 'triumph-' is in state.bills. */
  triumphBillInQueue: boolean;
  /** True when npcConsul is non-null. */
  npcConsulExists: boolean;

  // ── Direct fields synced from flags — persisted (Chunk 1B) ─────────────────
  /**
   * True when the Senate has been packed (pack-senate or lectio-senatus).
   * Adds +15 support to all player-sponsored bills while active.
   */
  senatePacked: boolean;
  /**
   * How many consecutive seasons the Dictator has overstayed.
   * After 3: fires evt-assassination-attempt.
   */
  dictatorOverstaySeasons: number;
  /** The man of the house who refused to resign. Null when nobody has. */
  dictatorOverstayerId: string | null;

  // ── Tribune candidacy ────────────────────────────────────────────────────────
  /** characterId of the family member who has declared Tribune candidacy, pending election. Null once resolved. */
  tribuneCandidateId: string | null;

  // ── Office action result modal ───────────────────────────────────────────────
  /** Populated after any office action resolves. Drives the result modal in CursusScreen. Cleared by clearOfficeActionResult. */
  lastOfficeActionResult: { actionName: string; text: string } | null;

  // ── Phase 1 — Agenda tablet (P1-A) ─────────────────────────────────────────
  /** Which start configuration launched this game. */
  startId: StartId;

  // ── Phase 5, Chunk P5-E — gens identity (alternate starting families) ──────
  // Four grammatical forms, all needed somewhere in the codebase's existing
  // flavor text (verified by the P5-E neutrality sweep) — stored explicitly
  // rather than derived, matching STARTING_CLANS' own precedent of storing
  // both `name: 'Gens Cornelia'` and `gensName: 'Cornelius'` side by side
  // rather than computing one from the other.
  /** Stable machine key. 'brutii' for the default family. */
  gensId: GensId;
  /** Set by the start; inherited by every heir. Patricians cannot be Tribune. */
  familyRank: FamilyRank;
  /** Masculine surname, e.g. 'Brutus' — used in character full names and
   *  generateSpouse/suggestChildName/generateCadet. */
  gensSurname: string;
  /** Feminine/adjectival form, e.g. 'Brutia' — used in "Gens {gensName}"
   *  phrasing (epilogue, historian paragraph, patron tier-up notice). */
  gensName: string;
  /** Collective plural, e.g. 'Brutii' — used in "the {gensPlural}" idioms
   *  (log messages, birth/adoption/client-join notices). */
  gensPlural: string;

  // ── Phase 5, Chunk P5-G — Difficulty preset ─────────────────────────────
  /** Chosen at new game (picker step after family selection), fixed for the
   *  run. Applied at exactly two seams — resourceEngine.calcResourceIncome's
   *  incomeMult and crisisEngine.calcIndividualEscalation's crisisMult (see
   *  BALANCE.difficulty). Recorded on AncestorRecord at epilogue time. */
  difficulty: DifficultyId;

  /** turnNumber of the last season the tablet auto-opened. −1 = never opened. Prevents re-open within same season. */
  agendaViewedTurn: number;
  /** True while the Agenda Tablet modal is open. */
  agendaVisible: boolean;
  /** Snapshot of the last completed season's resource/crisis/rome deltas. Displayed in SeasonOverlay and welcome-back recap (P1-D). */
  lastSeasonLedger: SeasonLedger | null;
  /** Epoch ms; updated on endSeason and app background. Used for the welcome-back 12-hour threshold (P1-D). */
  lastActiveAt: number;
  /** Phase 5, Chunk P5-I — stamped by saveLoad.ts's save()/exportSave() with
   *  CURRENT_SAVE_VERSION on every write; undefined on a fresh unsaved game
   *  and on any save written before this chunk. Purely informational today
   *  (see saveLoad.ts's own comment) — not read by any behavior branch. */
  saveVersion?: number;
  /** One-shot deep-link request. Set by agenda item taps; consumed and cleared by the App.tsx navigator (P1-C). */
  uiNavRequest: AgendaTarget | null;

  // ── App lifecycle (previously untyped — formalised here) ──────────────────
  gameStarted: boolean;
  debugMode: boolean;

  // ── Phase 2 — Instrumentation / telemetry (P2-A) ───────────────────────────
  // Local-only playtest telemetry for balance tuning (Chunk P2-E). No network
  // calls, no remote analytics — never leaves the device.
  /** Epoch ms when the current season began. Reset on new game and after each endSeason. */
  seasonStartedAt: number;
  /** Count of meaningful player actions taken this season. Reset each endSeason.
   *  The counted-action set is defined in Chunk P2-E. */
  actionsThisSeason: number;
  /** Fides spent on player actions this season. Reset each endSeason. */
  fidesSpentThisSeason: number;
  /** Denarii spent on player actions this season. Reset each endSeason. */
  denariiSpentThisSeason: number;
  /** Ring buffer (cap 40) of completed-season stats, pushed by endSeason before counters reset. */
  seasonStatsHistory: SeasonStats[];

  // ── Munificence (P2-F) ───────────────────────────────────────────────────────
  /** Ids of built Public Endowments. Each grants +BALANCE.munificence.publicEndowment.endowmentFidesPerSeason Fides/season (resourceEngine). */
  endowments: string[];
  /** Per-act usage tracking, keyed by MunificenceAct id. usesThisYear resets at the yearly rollover (turnSequencer, same gate as P2-D). */
  munificenceUsage: Record<string, { lastUsedTurn?: number; usesThisYear?: number; totalUses?: number }>;
  /** Standing (non-consumed) vote bonus from Grand Games — applied to every election in electionEngine while > 0.
   *  Decays by BALANCE.munificence.grandGames.electionVoteBonusDecayPerInterval every
   *  electionVoteBonusDecayIntervalYears (turnSequencer yearly rollover). Recasting Grand Games refreshes it. */
  grandGamesVoteBonus: number;
  /** Years remaining until the next decay tick on grandGamesVoteBonus. 0 when the bonus is inactive. */
  grandGamesBonusYearsUntilDecay: number;
}

export interface GameActions {
  // Turn
  endSeason: () => void;
  dismissSeasonOverlay: () => void;
  finishVoteCount: () => void;
  /** Phase 5, Chunk P5-A — DebugPanel's auto-season runner. Calls endSeason
   *  n times with no player input: any fired event is auto-answered with
   *  its first guaranteed (no-skillCheck) choice (falling back to the first
   *  choice if every choice rolls), any trial that enters 'in_session' is
   *  driven via fastResolveTrialSession, any birth naming is confirmed with
   *  its suggested name, and the season overlay is dismissed each
   *  iteration. Stops early if the run concludes (runFinished). Returns how
   *  many seasons actually completed and a note on anything that couldn't
   *  be auto-driven (the event-chain guard tripping — see implementation). */
  runIdleSeasons: (n: number) => { seasonsCompleted: number; stuckReason: string | null };

  // ── Phase 3, Chunk P3-E ───────────────────────────────────────────────────
  /** From EpilogueScreen — routes back to StartMenuScreen (App.tsx's
   *  existing `if (!gameStarted)` gate). Does not clear the finished save;
   *  reopening it (Continue) re-shows the same epilogue, which is
   *  correct — nothing to acknowledge/dismiss beyond navigating away. */
  returnToStartMenu: () => void;

  // ── Phase 3, Chunk P3-F ───────────────────────────────────────────────────
  /** From EpilogueScreen — only ever offered on a 'victory' record. Resumes
   *  the same save past 241 BC: un-finishes the run (so the board reopens
   *  instead of the epilogue) and clears pendingEpilogue (leaving it set
   *  would make the very next endSeason immediately re-detect the same
   *  epilogue and re-finish the run before the player took a single turn).
   *  currentEpilogueRecord is left as-is — harmless, since EpilogueScreen
   *  gates on runFinished, and it'll be overwritten if a later ending
   *  (e.g. a second, cadet-branch extinction) ever fires in Endless.
   *
   *  Campaign Map plan, Chunk C9 — also stands the Punic theatre down for
   *  good (the campaign step no-ops from here on, gated on `endlessMode` in
   *  turnSequencer.ts's step 6c): every `rome_state`-owned Army is removed
   *  ("stands down honorably"); every enemy-owned Army (`carthage`/
   *  `rome_rival`) is simply removed (the war is over); every `player`-owned
   *  Army is resolved per `personalArmyDecisions[armyId]` (default 'retain'
   *  if the caller omits an id) — 'disband' removes it outright, 'retain'
   *  folds its units back into its commander's `veterans` (via
   *  armyBattleBridge.armyUnitToTroop) if the commander is a living family
   *  member, otherwise it's removed the same as 'disband' (no one left to
   *  retain it for). EpilogueScreen gathers the decisions via a new
   *  confirmation modal before calling this (skipped entirely, called with
   *  `{}`, when there are no personal armies to decide on). */
  enterEndlessMode: (personalArmyDecisions: Record<string, 'retain' | 'disband'>) => void;

  // Resources
  spendResource: (resource: 'fides' | 'denarii', amount: number) => void;

  // Domus
  selectCharacter: (id: string) => void;
  /** The reply if the relative refuses, or null. */
  trainCharacter: (characterId: string, skill: keyof Character['skills']) => string | null;
  /** Set or empty (null) one block of the day. An unavailable choice is ignored. */
  setBlockChoice: (block: BlockId, choice: BlockChoice | null) => void;
  /** Spends the block and the money at once and brings candidates. */
  searchStaff: (role: HouseholdRoleId, block: BlockId) => void;
  /** False when nothing was done: a filled role needs `replace`. */
  hireStaff: (candidateId: string, replace?: boolean) => boolean;
  turnDownStaff: (role: HouseholdRoleId) => void;
  /** Takes a client who has been well looked after into the household. False
   *  when it cannot be done, or the role is filled and `replace` is not set. */
  promoteClient: (clientId: string, role: HouseholdRoleId, replace?: boolean) => boolean;
  dismissStaff: (staffId: string) => void;
  /** Give a tutor, bodyguard or adviser to a relative, or to nobody. Free.
   *  The reply if they will not be moved, or null. */
  assignStaff: (staffId: string, characterId: string | null) => string | null;
  /** A present of money to one of the staff. */
  giftStaff: (staffId: string) => void;
  /** Time off, taken the season after this one. */
  grantStaffLeave: (staffId: string) => void;
  /** Stay away from a refusable summons, or think better of it. */
  setSummonsDeclined: (block: BlockId, declined: boolean) => void;
  /** Take the pater's turn in the Senate. Saying nothing calls nothing. */
  makeSenateMove: (choice: SenateMoveChoice) => void;
  commissionLaudatio: () => void;
  performAdrogatio: () => void;

  // Curia
  expandBill: (billId: string, type: 'vote' | 'speech' | 'filibuster') => void;
  collapseBill: () => void;
  voteBill: (billId: string, vote: 'vote_for' | 'vote_against') => void;
  speechBill: (billId: string, direction: 'for' | 'against') => void;
  filibusterBill: (billId: string) => void;
  /** `toPlebs` sends a Tribune's proposal to the plebs as a plebiscite. */
  submitBill: (template: Omit<Bill, 'id'>, options?: { toPlebs?: boolean }) => void;

  // Munificence (P2-F)
  performMunificence: (actId: string) => void;

  // Forum
  expandClan: (clanId: string) => void;
  selectLeader: (leaderId: string | null) => void;
  buyInfluence: (leaderId: string) => void;
  forgeAlliance: (leaderId: string) => void;
  /** The reply if the relative refuses, or null. */
  arrangeMarriageForum: (leaderId: string, relativeId: string) => string | null;
  /** The reply if the relative refuses, or null. */
  gatherIntelligence: (leaderId: string, agentId: string) => string | null;

  // Phase 4, Chunk P4-B — Secret verbs
  leverageSecretForBill: (secretId: string, billId: string, direction: 'for' | 'against') => void;
  leverageSecretForElection: (secretId: string) => void;
  extortSecret: (secretId: string) => void;
  stopExtortion: (secretId: string) => void;
  burnSecret: (secretId: string) => void;
  payOffSecret: (secretId: string) => void;
  /** The reply if the relative refuses, or null. */
  discreditSecret: (secretId: string, agentId: string) => string | null;

  // Cursus
  declareCampaign: (officeId: OfficeId) => void;
  /** A consul of the house names a Dictator in an emergency. */
  nameDictator: (candidateId: string) => void;
  useOfficeAction: (actionId: string) => void;

  // Clientela
  addClient: (type: ClientType, name: string, flavourTitle: string, flavourText: string) => void;
  removeClient: (clientId: string) => void;

  // Assets (Feature 1) — now Provinciae → Latium's holdings. July 2026
  // fixes, Chunk E — locationId is 'latium' or a CityState.id; unifies what
  // used to be this pair plus a separate purchaseCityAsset/upgradeCityAsset
  // pair, now that both read the same AssetDefinition/OwnedAsset shape.
  purchaseAsset: (locationId: string, definitionId: string) => void;
  upgradeAsset: (locationId: string, definitionId: string) => void;

  // Family House
  rentShop: (slotIndex: number, businessType: BusinessType) => void;
  vacateShop: (slotIndex: number) => void;
  improveShop: (slotIndex: number) => void;
  buyFurnishing: (furnishingId: string) => void;
  putAwayFurnishing: (furnishingId: string) => void;
  bringOutFurnishing: (furnishingId: string) => void;
  dismissFurnishing: (furnishingId: string) => void;
  mendRoof: () => void;
  /** A measure from the stores to a client in Rome who is waiting on the
   *  house: it meets their need and earns Fides. */
  giveGrain: (clientId: string) => void;

  // Cursus — family member campaigns
  /** The reply if the relative refuses, or null. */
  declareFamilyCampaign: (characterId: string, officeId: OfficeId) => string | null;

  // Ambitions
  selectAmbition: (definitionId: string, scope: 'family' | 'character', assignedCharacterId?: string) => void;
  dismissAmbitionSelection: () => void;
  clearAmbitionScope: (scope: 'family' | 'character') => void;
  requestAmbitionChange: (scope: 'family' | 'character') => void;

  // Reputation
  adjustClanReputation: (clanId: string, delta: number, clanName: string) => void;

  // Trials — Phase 4, Chunk P4-C
  fileProsecution: (targetLeaderId: string, startDelay: number, speakerId?: string) => void;
  setTrialApproach: (trialId: string, approach: TrialApproach) => void;
  setTrialSpeaker: (trialId: string, characterId: string) => void;
  // Trials — the Basilica's prep catalog (Phase 4, Chunk P4-D). Supersedes
  // takeTrialAction/TRIAL_ACTIONS (retired) — every verb, both seats.
  /** The reply if the relative refuses, or null. */
  gatherTrialEvidence: (trialId: string, agentId: string) => string | null;
  presentSecretAsEvidence: (trialId: string, secretId: string) => void;
  secureTrialWitness: (trialId: string) => void;
  prepareTrialOration: (trialId: string) => void;
  invokeTrialAncestors: (trialId: string) => void;
  bribeTrialJurors: (trialId: string, clanId: string) => void;
  bribeTrialPraetor: (trialId: string) => void;
  intimidateTrialWitness: (trialId: string) => void;
  selectTrialForBasilica: (trialId: string | null) => void;
  requestSection: (section: TabSection | null) => void;
  requestSheet: (sheet: SheetRef | null) => void;
  /** Curia Tab Redesign, Chunk C2 — see curiaBillTargetRequest's field comment. */
  requestCuriaBillTarget: (billId: string | null) => void;
  // Trial day — Phase 4, Chunk P4-E
  answerTrialBeat: (trialId: string, beatId: string, responseId: string) => void;
  fastResolveTrialSession: (trialId: string) => void;

  // Birth
  confirmBirthNaming: (name: string) => void;
  dismissBirthNaming: () => void;

  // Events
  resolveEvent: (choiceId: string, previewClientName?: string) => void;
  /** Take a lead or a way out from the file of an open law case. */
  chooseInCase: (defId: string, choiceId: string) => void;
  dismissEvent: () => void;

  // Legislation
  proposeRepeal: (lawId: string) => void;
  expireLaw: (lawId: string) => void;

  // App flow
  /** Start a new game with the chosen start configuration. Default is standard. */
  startGame: (startId?: StartId, mode?: 'senator' | 'debug', difficulty?: DifficultyId) => void;

  // Log
  addLog: (text: string, type?: LogEntry['type']) => void;
  addCursusLog: (text: string, type?: LogEntry['type']) => void;

  // ── Provinciae ────────────────────────────────────────────────────────
  updateCityPolicy: (cityId: string, policy: GovernorPolicy) => void;
  resolveAmbassadorAction: (provinceId: string, actionId: AmbassadorActionId) => void;
  /** July 2026 fixes, Chunk D — resolves state.activeCityEvent's chosen
   *  option (governor/ambassador city event card). No-ops if none is active. */
  resolveCityEventChoice: (optionId: string) => void;
  /** Clears state.activeCityEvent without applying any effect (mirrors dismissEvent). */
  dismissCityEvent: () => void;
  proposeIncorporationBill: (provinceId: string) => void;
  proposeDeclareWarBill: (provinceId: string) => void;
  /** Returns the reply if the relative refuses, or null. */
  seekAmbassadorPosting: (provinceId: string) => string | null;
  /** Asks a relative to lead a wing; changes nothing. The reply if they refuse, or null. */
  askCaptain: (characterId: string) => string | null;
  recruitCityClient: (cityId: string, clientId: string) => void;
  updateCities: (cities: CityState[]) => void;

  // ── Campaign Map plan, Chunk C2 — armies ────────────────────────────────
  /** Debug-only entry point (per C2's "creatable in debug" goal) — C3 adds
   *  the real muster flow. Spawns a fresh Army with the given shape. */
  spawnArmy: (army: Army) => void;
  combineArmies: (armyIdA: string, armyIdB: string) => void;
  /** The reply if the relative refuses, or null. */
  divideArmy: (armyId: string, unitIds: string[], newCommanderId?: string | null) => string | null;
  /** Character must exist in `family` (i.e. be alive — this codebase has no
   *  other "is this character alive" signal); no location gate is enforced
   *  since Character has no location field at all today — the plan's own
   *  fallback allowance for exactly this case. Returns the reply if the relative refuses, or null. */
  assignArmyCommander: (armyId: string, characterId: string | null) => string | null;
  setArmyStance: (armyId: string, stance: Army['stance']) => void;
  /** Campaign Map plan, Chunk C3 — raises one cohort in `regionId` at the
   *  given tier. `targetArmyId`, if given, must be a player-owned Army
   *  already at `regionId` — the cohort joins it instead of forming a new
   *  Army. No-ops silently if quoteMuster's eligibility/imperium/denarii
   *  checks fail (mirrors this file's other guard-clause action convention
   *  — the panel is expected to disable the button first). */
  raiseTroops: (regionId: RegionId, tier: MusterTier, targetArmyId?: string | null) => void;

  /** Asks an NPC consul for an officer's post, optionally as a favour. Returns the reply if the relative refuses, or null. */
  petitionForPost: (commandId: string, characterId: string, kind: OfficerPostKind, asFavour: boolean) => string | null;
  /** A consul of the house names one of his own men. Returns the reply if the relative refuses, or null. */
  appointOfficer: (commandId: string, characterId: string, kind: OfficerPostKind) => string | null;
  /** A consul of the house grants or refuses a leader's petition. */
  answerPetition: (commandId: string, petitionId: string, accept: boolean) => void;
  /** Sends a man of the house to serve in the ranks, which goes on his record. Returns the reply if the relative refuses, or null. */
  serveInRanks: (characterId: string) => string | null;

  // ── Campaign Map plan, Chunk C5 — Movement ───────────────────────────────
  /** Issues (or replaces) `armyId`'s order for this season — the ONLY entry
   *  point, so every stored order is guaranteed to have come from that
   *  army's own `movementEngine.reachable()` set (valid, in-budget,
   *  correctly intent-labelled). No-ops for an unmanageable army (not
   *  'player'/'rome_state' — mirrors ArmyCard's own canManage gate) or an
   *  unreachable/blocked destination. `raiding`, if true, no-ops as well
   *  against a friendly-controlled destination (see movementEngine
   *  .buildMovementOrder's `raidable` check) — raiding your own territory
   *  isn't a valid order. Nothing resolves the order yet — C7 does, and
   *  clears `ordersThisSeason` afterward. */
  issueMovementOrder: (armyId: string, destinationRegionId: RegionId, forcedMarch: boolean, raiding?: boolean) => void;
  clearOrder: (armyId: string) => void;

  // ── Campaign Map plan, Chunk C7/C8 — Turn-end resolution & the battle bridge ─
  /** Dismisses the playback (MapView's playback mode) once the player has
   *  watched or skipped it — clears campaignLog only, never pendingEngagements
   *  (a pending battle keeps its own agenda/interstitial alive independently
   *  of whether the map animation has been seen). */
  dismissCampaignLog: () => void;
  /** "Trust the Legate" — resolves one pending engagement via
   *  engine/battle/abstractResolver.ts's real resolver (Chunk C7's own
   *  stub, superseded by C8) and removes it from pendingEngagements. Applies
   *  any commanderFateRolls the resolver rolled for a real family-member
   *  commander (wound/capture/death) via armyBattleBridge.applyCommanderFate. */
  resolveEngagementAbstract: (engagementId: string) => void;
  /** "Take the Field" — Chunk C8. Stages a REAL tactical battle
   *  (battleEngine/DeploymentBoard/BattleScreen — the same M5 pipeline the
   *  sandbox and M9 set-piece flows already use) from a pending engagement's
   *  two Armies. If the Rome-side army is leaderless, auto-assigns the
   *  player's paterfamilias as its commander (permanently — see this
   *  action's own implementation comment) so DeploymentBoard has someone to
   *  draw a stratagem hand/roster martial for; "Trust the Legate" has no such
   *  fallback, since there's no legate to trust in the first place. No-op if
   *  the engagement doesn't exist or the player has no living paterfamilias
   *  to fall back on. */
  takeTheFieldForEngagement: (engagementId: string) => void;

  // ── Military (Chunk M) ──────────────────────────────────────────────────
  raiseLevy: (characterId: string, musterProvinceId: string) => void;
  musterVeterans: (characterId: string) => void;
  disbandTroops: (characterId: string, troopIds: string[]) => void;
  /** Military Overhaul M8 — army-scope, once per year (see the action's own comment). */
  payDonative: (characterId: string) => void;
  updateLocalSupportForPlayer: (provinceId: string, delta: number) => void;
  /** `volunteerId` also sends that relative as its officer; if they refuse, no
   *  campaign starts. Returns the reply if a relative refuses, or null. */
  startCampaign: (provinceId: string, type: CampaignState['type'], volunteerId?: string) => string | null;
  /** The War Room: one allocation a season on a campaign the house commands. */
  commitCampaignSeason: (provinceId: string, allocation: CampaignAllocation) => void;
  /** The reply if the relative refuses, or null. */
  volunteerOfficer: (provinceId: string, characterId: string) => string | null;
  resolveOfficerDecision: (provinceId: string, decisionIndex: number, tookRisk: boolean) => void;

  // ── Military Overhaul M4 — battle bridge ──────────────────────────────────
  // Thin wrappers over musterEngine.ts's pure functions (per the plan's
  // cross-chunk note). Callers pass the finished BattleState/BattleOutcome
  // directly (M5's returnFromBattle is the one production caller now; this
  // shape is also exactly what a headless debug harness needs).
  resolveBattleOutcome: (
    battleState: BattleState,
    romeSide: BattleSide,
    outcome: BattleOutcome,
    ctx: BattleBridgeContext,
  ) => void;
  payRansom: (characterId: string) => void;
  negotiateRansom: (characterId: string) => void;
  refuseRansom: (characterId: string) => void;
  /** Campaign Map plan, Chunk C8 — the Army-flavored analog of
   *  resolveBattleOutcome above, called from returnFromBattle when
   *  activeBattleBridgeCtx is a CampaignBattleBridgeContext instead of a
   *  BattleBridgeContext. See engine/battle/armyBattleBridge.ts. */
  resolveCampaignBattleOutcome: (
    battleState: BattleState,
    outcome: BattleOutcome,
    ctx: CampaignBattleBridgeContext,
  ) => void;

  // ── Military Overhaul M5 — battle session (deployment, orders, UI entry) ──
  /** Debug-only entry point (DebugPanel "Launch Sandbox Battle" — M11 expands
   *  this into a full army builder). Musters the player's own family/troops
   *  as the attacker (synthesizing a small starting force if they have none,
   *  so the M4 write-back has real records to exercise) against a synthetic
   *  Carthaginian defender, and stages it in activeBattleSetup. */
  startSandboxBattle: () => void;
  /** Military Overhaul M11 — DebugPanel's full army builder. Both sides are
   *  built entirely from the given unit lists and staged via
   *  battleAi.chooseDeployment against the given stock general profiles
   *  (decoupled from the player's real family/troops, unlike
   *  startSandboxBattle — this is for reproducing arbitrary compositions,
   *  not roleplaying the current save). No M4/M8 write-back bridge context
   *  is meaningful here (no real strategic-layer army to update), so
   *  returnFromBattle no-ops its resolveBattleOutcome call for this session
   *  (bridgeCtx.troopOwnerCharacterId is set to a sentinel that doesn't
   *  match any real character). */
  startCustomSandboxBattle: (
    attackerUnits: BattleUnit[],
    attackerGeneralProfileId: string,
    defenderUnits: BattleUnit[],
    defenderGeneralProfileId: string,
    terrainId: string,
    seed?: number,
  ) => void;
  /** DeploymentBoard calls this once the player presses "Give Battle" — runs
   *  battleEngine.initBattle with the (possibly player-edited) deployments
   *  staged locally in the component, and sets activeBattle. */
  commitDeployment: (attackerDeployment: Deployment, defenderDeployment: Deployment) => void;
  cancelDeployment: () => void;
  submitBattleOrders: (ordersAttacker: SideOrders, ordersDefender: SideOrders) => void;
  submitBattleBreakDecision: (laneId: LaneId, decision: 'pursue' | 'wheel', targetLane?: LaneId) => void;
  /** "Return to Rome" — applies the M4 write-back via resolveBattleOutcome
   *  using the bridgeCtx captured at deployment time, then clears activeBattle. */
  returnFromBattle: () => void;

  // ── Military Overhaul M9 — war score & set-piece scheduling ──────────────
  /** Debug-only entry point (no real "declare war" trigger exists yet — see
   *  warEngine.ts's header comment). No-ops if an active war already exists
   *  against the same enemyId. */
  startWar: (enemyId: string, scale: WarState['scale'], provinceId?: string | null) => void;
  /** Debug-only — marks a war inactive (kept in `wars` for any later
   *  treaty/history reference, not removed). */
  endWar: (warId: string) => void;

  // ── Military Overhaul M10 — peace: negotiation & Senate ratification ─────
  /** Sue-tier AI offer, "Accept" — applies the offer's terms immediately
   *  (no Senate vote at this tier), ends the war. No-ops without a pending
   *  war.treaty at stage 'ai_offer'. */
  acceptAiTreatyOffer: (warId: string) => void;
  /** Sue-tier AI offer, "Refuse" — costs nothing mechanical per the plan
   *  beyond a small dignitas ding (BALANCE.war.treaty
   *  .refuseAiOfferLifetimeDignitasPenalty); war continues, offer cleared. */
  refuseAiTreatyOffer: (warId: string) => void;
  /** Tables a term package as a special Senate bill (warEngine.buildTreatyBill),
   *  through the existing bill pipeline — resolves on a normal season-end
   *  pass like any other bill. Gated on a consul in the house per the
   *  M10 scope decision (negotiation is a consular act). No-ops if the war
   *  already has a treaty pending, or during the 4-turn re-table lockout
   *  after a failed ratification. */
  tableTreaty: (warId: string, termIds: string[]) => void;

  // ── Canvassing ──────────────────────────────────────────────────────────
  speakForCampaign: (race: ContestId, target: SpeechTarget) => void;
  callCampaignFavour: (race: ContestId, leaderId: string) => void;
  bribeBlock: (race: ContestId, blockId: VoteBlockId) => void;
  nameOmen: (race: ContestId) => void;
  /** The side the house backs before an assembly counts a question. */
  setQuestionSide: (billId: string, side: 'yes' | 'no') => void;
  /** A player Tribune strikes a proposal out before its count. */
  vetoBill: (billId: string) => void;

  // ── Office actions (Chunk 1B) ─────────────────────────────────────────────
  /**
   * Resolve an office action for a character.
   * Routes through officeActionEngine.resolveOfficeAction.
   * For actions requiring a player-chosen target (province, leader, clan),
   * supply targetContext with the relevant id.
   */
  takeOfficeAction: (
    actionId: string,
    characterId: string,
    targetContext?: OfficeActionTargetContext,
  ) => void;

  /**
   * Declare a family member as Tribune of the Plebs candidate.
   * Blocked if the character already holds another office, or if tribuneHolder is set.
   * Returns the reply if the relative refuses, or null.
   */
  declareTribuneCandidate: (characterId: string) => string | null;
  /** Answer the omen in `pendingOmen`. Unless it is heeded, the action it came
   *  before goes ahead. */
  answerOmen: (answer: OmenAnswer) => void;

  /** Dismiss the office action result modal. */
  clearOfficeActionResult: () => void;

  // ── Phase 1 — Agenda tablet (P1-A; auto-open logic derived in App.tsx in P1-C) ──
  /** Open the Agenda Tablet modal and record the viewed turn. */
  showAgenda: () => void;
  /** Close the Agenda Tablet modal. */
  dismissAgenda: () => void;
  /**
   * Request navigation to a tab with an optional entity payload.
   * App.tsx watches uiNavRequest and executes the navigation, then calls clearNavRequest().
   */
  requestNavigation: (target: AgendaTarget) => void;
  /** Clear a consumed navigation request. Called by App.tsx after the nav executes. */
  clearNavRequest: () => void;

  // ── Phase 1 — Season ledger + autosave (P1-D) ─────────────────────────────
  /**
   * Load a saved game. Spreads INITIAL_STATE under savedState so fields added
   * after a save was written fall back to their initial values (migration guard).
   * Always resets UI-only fields to safe defaults.
   */
  loadGame: (savedState: GameState) => void;
  /** Stamp lastActiveAt = Date.now(). Called on foreground/background by App.tsx. */
  tickLastActive: () => void;
}

/** A ransom choice for a captive relative or one of the staff, with whichever
 *  of the two lists it changes. */
const ransom = (s: GameState, id: string, choice: 'pay' | 'negotiate' | 'refuse', intrigus: number) => {
  const ofStaff = s.staff.some(x => x.id === id);
  if (ofStaff) {
    const { family: staff, ...rest } = resolveRansomChoice(s.staff, id, choice, intrigus);
    return { ...rest, people: { staff } };
  }
  const { family, ...rest } = resolveRansomChoice(s.family, id, choice, intrigus);
  return { ...rest, people: { family } };
};

/** The reply if this relative or one of the staff refuses what is asked, or null. */
const refusalFrom = (s: GameState, characterId: string | null | undefined, request: Request): string | null => {
  const person = s.family.find(c => c.id === characterId) ?? s.staff.find(x => x.id === characterId);
  return person ? refusalOf(s, person, request) : null;
};

/** The house once one of its own is given an army to command. */
const givenArmy = (s: GameState, characterId: string, armyName: string) =>
  actedFor(
    changeLoyaltyOf(s.family, characterId, BALANCE.loyalty.office, `Given command of ${armyName}`, s.turnNumber),
    characterId, 'command', s.turnNumber,
  );

let _logId = 0;
function mkLog(turn: string, text: string, type: LogEntry['type'] = 'neutral'): LogEntry {
  return { id: `log-${_logId++}`, turn, text, type };
}

// ─── Campaign Map plan, Chunk C1 — theatre init ────────────────────────────

/** Seeds TheatreState.controllers from each Region's static startingController
 *  (data/theatreMap.ts); `contested` starts empty — C7's turn-end resolution
 *  is the only writer once that chunk lands. */
function buildInitialTheatreState(): TheatreState {
  const controllers = {} as TheatreState['controllers'];
  const musteredThisYear = {} as TheatreState['musteredThisYear'];
  for (const region of REGIONS) {
    controllers[region.id] = region.startingController;
    musteredThisYear[region.id] = 0;
  }
  return { controllers, contested: {} as TheatreState['contested'], musteredThisYear };
}

// ─── Military Overhaul M5 — sandbox battle helpers ───────────────────────────
// Debug-only content (DebugPanel "Launch Sandbox Battle"). M11 replaces this
// with a real army builder — kept intentionally minimal here.

/** Spreads units across the three lanes (cavalry restricted to wings, per
 *  battleEngine.initBattle's validation), all in 'line' formation, no
 *  captains assigned — the player can reassign everything on the
 *  DeploymentBoard before committing. */
function buildDefaultDeployment(units: BattleUnit[]): Deployment {
  const isCavalry = (u: BattleUnit) => u.unitClass === 'cavalry_heavy' || u.unitClass === 'cavalry_light';
  const cavalry = units.filter(isCavalry);
  const rest = units.filter(u => !isCavalry(u));

  const left: BattleUnit[] = [];
  const centre: BattleUnit[] = [];
  const right: BattleUnit[] = [];

  cavalry.forEach((u, i) => (i % 2 === 0 ? left : right).push(u));
  rest.forEach((u, i) => {
    const slot = i % 3;
    (slot === 0 ? left : slot === 1 ? centre : right).push(u);
  });

  const lanes: Record<LaneId, LaneAssignment> = {
    left:   { units: left,   captainId: null, formation: 'line' },
    centre: { units: centre, captainId: null, formation: 'line' },
    right:  { units: right,  captainId: null, formation: 'line' },
  };
  return { lanes, reserve: [], commanderStation: 'centre' };
}

/** A fixed, flavorful Carthaginian preset — no strategic backing (enemy
 *  armies aren't strategic records in this game, per musterEngine.ts). */
function buildSandboxDefenderArmy(): BattleUnit[] {
  const mk = (id: string, unitClass: UnitClass, veterancy: Veterancy = 'trained'): BattleUnit => ({
    id, unitClass, strength: 90, veterancy, loyalty: 60, elephantSteady: false,
  });
  return [
    mk('cart-1', 'spear_foot'), mk('cart-2', 'spear_foot'), mk('cart-3', 'spear_foot'),
    mk('cart-4', 'skirmisher'), mk('cart-5', 'skirmisher'),
    mk('cart-6', 'cavalry_light'), mk('cart-7', 'cavalry_heavy'),
    mk('cart-8', 'elephant', 'veteran'),
  ];
}

export const INITIAL_FAMILY_REPUTATIONS: Record<string, number> = Object.fromEntries(
  STARTING_CLANS.map((c) => [c.id, 0])
);

/** A battle's write-back rolls derive from its own seed, offset from the
 *  streams that seeded its hands and rounds. */
const battleAftermathRng = (battleSeed: number): RngFn => makeSeededRng(battleSeed ^ 0x3c6ef372);

/** A trial's identity for seeding, independent of its clock-stamped id. */
const trialRngKey = (t: TrialState): string =>
  JSON.stringify([t.seat, t.charge, t.prosecutor, t.defendant, t.filedSeason]);

/** portrait-fixes.md Chunk 6 — assigns starting portrait variants to every
 *  clan leader and non-bespoke-override family member at game creation.
 *  Bespoke-override characters (pc-1/npc-wife/npc-son/npc-daughter) are left
 *  without a portraitVariant — portraitAssets.characterOverride always wins
 *  over the archetype pool regardless, so assigning one would be inert. */
function assignStartingPortraitVariants(
  clans: Clan[],
  family: Character[],
  rng: RngFn,
): { clans: Clan[]; family: Character[]; cycles: Record<string, number[]> } {
  let cycles: Record<string, number[]> = {};

  const nextClans = clans.map((clan) => ({
    ...clan,
    leaders: clan.leaders.map((leader) => {
      const gender = genderForLeader(leader);
      const result = portraitAssets.assignVariant(clan.id, gender, cycles, rng);
      cycles = result.cycles;
      return { ...leader, portraitVariant: result.variant };
    }),
  }));

  const nextFamily = family.map((character) => {
    if (portraitAssets.characterOverride(character.id)) return character;
    const gender = genderForCharacter(character);
    const result = portraitAssets.assignVariant('house', gender, cycles, rng);
    cycles = result.cycles;
    return { ...character, portraitVariant: result.variant };
  });

  return { clans: nextClans, family: nextFamily, cycles };
}

/** portrait-fixes.md Chunk 6 hotfix — backfills a portraitVariant for any
 *  clan leader / non-bespoke-override family member loaded from a save that
 *  predates variant assignment (or was captured before this session's
 *  in-memory game state ever ran through it — e.g. a dev session that's been
 *  hot-reloading since before this system landed). Leaves already-assigned
 *  entries untouched; only advances portraitVariantCycles for slots it
 *  actually assigns into, so it's safe to run on every load unconditionally. */
function backfillMissingPortraitVariants(
  clans: Clan[],
  family: Character[],
  existingCycles: Record<string, number[]> | undefined,
  rng: RngFn,
): { clans: Clan[]; family: Character[]; cycles: Record<string, number[]> } {
  let cycles = existingCycles ?? {};

  const nextClans = clans.map((clan) => ({
    ...clan,
    leaders: clan.leaders.map((leader) => {
      if (leader.portraitVariant !== undefined) return leader;
      const gender = genderForLeader(leader);
      const result = portraitAssets.assignVariant(clan.id, gender, cycles, rng);
      cycles = result.cycles;
      return { ...leader, portraitVariant: result.variant };
    }),
  }));

  const nextFamily = family.map((character) => {
    if (character.portraitVariant !== undefined) return character;
    if (portraitAssets.characterOverride(character.id)) return character;
    const gender = genderForCharacter(character);
    const result = portraitAssets.assignVariant('house', gender, cycles, rng);
    cycles = result.cycles;
    return { ...character, portraitVariant: result.variant };
  });

  return { clans: nextClans, family: nextFamily, cycles };
}

export const INITIAL_STATE: GameState = {
  year: -264,
  turnNumber: 1,
  seasonIndex: 0,

  fides: 30,
  denarii: 200,
  imperium: 0,

  popularesRel: 0,
  optimatesRel: 0,

  rome: { stability: 70, plebs: 60, treasury: 50 },

  crisisLevel: 15,

  crisis: {
    war:          { id: 'war',          level: 20, tier: 1, namedCrisis: 'Border Tensions' },
    unrest:       { id: 'unrest',       level: 10, tier: 0, namedCrisis: null },
    constitution: { id: 'constitution', level: 5,  tier: 0, namedCrisis: null },
    economy:      { id: 'economy',      level: 15, tier: 0, namedCrisis: null },
  },

  flags: {},

  family: STARTING_FAMILY,
  selectedCharacterId: 'pc-1',
  selectedTrialId: null,
  sectionRequest: null,
  sheetRequest: null,
  curiaBillTargetRequest: null,
  trainedThisSeason: [],
  seasonPlan: EMPTY_SEASON_PLAN,
  lastSeasonPlan: EMPTY_SEASON_PLAN,
  planNotices: {},
  summonses: [],
  pendingSuccession: null,
  regency: null,
  // P3-D — real value assigned by startGame (generateCadet()); null here is
  // only ever seen transiently between INITIAL_STATE construction and
  // startGame's set() call.
  cadetBranch: null,
  cadetBranchUsed: false,
  legacyPenaltyMult: 1,
  highestOfficeEverHeld: null,
  paterfamiliasGenerations: 1,
  gensFoundedYear: -264,
  runFinished: false,
  currentEpilogueRecord: null,
  endlessMode: false,

  bills: STARTING_BILLS,
  _expandedBill: null,
  _expandedType: null,
  billIdSeq: 1000,
  rngSeed: 0, // real value assigned by startGame
  rngDraws: {},

  clans: STARTING_CLANS,
  obligations: [],
  expandedClanId: null,
  selectedLeaderId: null,
  // Real starting values assigned by startGame (assignPortraitVariant per
  // starting leader/family member) — {} here is only ever seen transiently
  // between INITIAL_STATE construction and startGame's set() call, same
  // idiom as cadetBranch above.
  portraitVariantCycles: {},
  // Phase 4, Chunk P4-G — the Claudius arc's starting Secret (design point 1,
  // "exists from game start"). acquiredSeason: 1 matches turnNumber's own
  // starting value above, so scanNpcSecretDecisions' `acquiredSeason <
  // turnNumber` pacing guard excludes it from the generic scan on turn 1
  // (turnSequencer.ts step 9b also excludes it by id explicitly — belt and
  // braces, since that guard alone wouldn't survive turn 2 onward).
  secrets: [buildClaudiusStartingSecret('pc-1', 1)],
  latentSecrets: [],
  pendingSecretDemand: null,
  claudiusPatience: null,

  heldOffices: [],
  campaigning: null,
  campaigningCharacterId: null,
  campaignVotes: {},
  electionRivals: [],
  pendingAmbitionScopes: ['family', 'character'],

  clients: [],

  ownedAssets: [],
  // Family House — a modest starter house in the Subura, free (the player is
  // never "homeless"). shopSlots read from the location
  // def itself rather than hardcoded, so it can't drift out of sync.
  honouredDead: [],
  senateMove: null,
  senateActed: false,
  senate: outsideSeat(),
  house: {
    locationId: 'subura',
    shops: Array(getHouseLocationDefinition('subura')?.shopSlots ?? 0).fill(null),
    turnAcquired: 1,
    improvedShops: [],
    furnishings: [],
    storedFurnishings: [],
    recentlyShown: [],
    spoils: [],
    roofLeaking: false,
    grain: 0,
  },
  familyReputations: INITIAL_FAMILY_REPUTATIONS,
  ambitions: [],
  legacyObjectives: initLegacyObjectives(),
  grantedMilestoneTraits: [],
  pendingTraitReports: [],
  omensAnswered: [],
  pendingOmen: null,
  pendingAmbitionReports: [],
  patronTier: 0,
  lifetimeDignitas: 0,
  trials: [],

  activeLaws: [],
  passedBills: [],

  pendingEvents: [],
  activeEvent: null,
  scheduledFollowUps: [],
  cases: [],
  caseWork: [],
  staff: [],
  staffSearches: [],
  activeCityEvent: null,
  pendingBirthNaming: null,

  log: [mkLog('264 BC · Spring', 'The Junii begin their ascent.', 'neutral')],
  cursusLog: [],

  seasonOverlayVisible: false,
  voteCountPending: false,
  seasonOverlayEvents: [],

  // Provinciae
  cities: buildInitialCityStates(),
  lifetimeImperium: 0,
  theatre: buildInitialTheatreState(),
  armies: [],
  commands: [],
  campaignLog: null,
  pendingEngagements: [],

  // Military (Chunk M)
  senateResponse: null,

  // Military Overhaul M9 — war score
  wars: [],
  pendingEpilogue: null,

  // Military Overhaul M5 — battle session
  activeBattleSetup: null,
  activeBattle: null,
  activeBattleBridgeCtx: null,

  campaignEfforts: {},
  failedQuestions: [],
  lastNpcVeto: null,
  voteResults: [],

  // ── Chunk 1B ────────────────────────────────────────────────────────────
  npcConsul: null,

  tribuneHolder: null,
  tribuneImmunity: false,
  tribuneSeasonsServed: 0,
  tribuneHostilityDebt: {},
  tribuneCandidateId: null,

  consulAuthorityActive: false,
  consulAuthoritySeasonsRemaining: 0,
  npcTribuneActive: true,

  activeCampaignExists: false,
  familyHasTroops: false,
  anyCityHasRoads: false,
  triumphBillInQueue: false,
  npcConsulExists: false,

  senatePacked: false,
  dictatorOverstaySeasons: 0,
  dictatorOverstayerId: null,

  lastOfficeActionResult: null,

  // ── Phase 1 — Agenda tablet (P1-A) ─────────────────────────────────────────
  startId: 'standard' as StartId,

  // ── Phase 5, Chunk P5-E — gens identity ────────────────────────────────────
  gensId: 'brutii' as GensId,
  familyRank: 'plebeian' as FamilyRank,
  gensSurname: 'Brutus',
  gensName: 'Junia',
  gensPlural: 'Junii',

  // ── Phase 5, Chunk P5-G — Difficulty preset ────────────────────────────────
  difficulty: 'aequus' as DifficultyId,

  agendaViewedTurn: -1,
  agendaVisible: false,
  lastSeasonLedger: null,
  lastActiveAt: Date.now(),
  uiNavRequest: null,

  gameStarted: false,
  debugMode: false,

  // ── Phase 2 — Instrumentation / telemetry (P2-A) ───────────────────────────
  seasonStartedAt: Date.now(),
  actionsThisSeason: 0,
  fidesSpentThisSeason: 0,
  denariiSpentThisSeason: 0,
  seasonStatsHistory: [],

  // ── Munificence (P2-F) ───────────────────────────────────────────────────────
  endowments: [],
  munificenceUsage: {},
  grandGamesVoteBonus: 0,
  grandGamesBonusYearsUntilDecay: 0,
} as any;


const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];

function turnLabel(state: GameState): string {
  return `${Math.abs(state.year)} BC · ${SEASON_NAMES[state.seasonIndex]}`;
}

/** Campaign Map plan, Chunk C9 — a DEFERRED battle's momentum feed + warScore
 *  recompute. campaignResolver.resolveCampaignSeason's own step 8 already
 *  did this for every battle resolved DURING that season's pass; a
 *  player-manageable engagement can resolve LATER (the interstitial waits
 *  on the player), after that pass already finished — this is the same
 *  math, applied once more right when that deferred battle actually
 *  resolves, so its result isn't silently lost until next season. Does NOT
 *  decay momentum (that's a once-per-season thing, already done this
 *  season) — only adds this battle's delta and refreshes warScore from the
 *  CURRENT (post-battle) armies/cities against the momentum this produces. */
function applyDeferredBattleToWarStanding(
  wars: WarState[],
  armies: Army[],
  cities: CityState[],
  winnerPower: 'rome' | 'carthage',
  tier: 'marginal' | 'clear' | 'crushing',
): WarState[] {
  const bumped = applyBattleMomentum(wars, 'carthage', winnerPower, tier);
  const sicilyControl = computeSicilyControl(cities);
  const armyBalance = computeArmyBalance(armies);
  return bumped.map(w => {
    if (!w.active || w.scale !== 'major' || w.enemyId !== 'carthage') return w;
    const wearinessGap = computeWearinessGap(w.weariness, w.enemyWeariness);
    return { ...w, warScore: computeWarScore(sicilyControl, armyBalance, w.momentum, wearinessGap) };
  });
}

// P2-E — spread into the set() call of every "meaningful action" (E1's counted-action
// list, see plan §P2-E) on its success path only (i.e. after all guard-clause early
// returns). Not incremented on navigation, forced event choices, End Season, or birth naming.
function bumpActions(s: GameState): Pick<GameState, 'actionsThisSeason'> {
  return { actionsThisSeason: s.actionsThisSeason + 1 };
}

// P2-E — tracks gross Fides/Denarii spent this season (P2-A counters, never wired
// until now). Pass the literal cost paid, not a net delta — gains from the same
// action (e.g. Munificence's Public Feast granting Fides) are not netted out here.
function bumpSpend(s: GameState, spend: { fides?: number; denarii?: number }):
  Pick<GameState, 'fidesSpentThisSeason' | 'denariiSpentThisSeason'> {
  return {
    fidesSpentThisSeason:   s.fidesSpentThisSeason   + (spend.fides   ?? 0),
    denariiSpentThisSeason: s.denariiSpentThisSeason + (spend.denarii ?? 0),
  };
}

function findClanAndLeader(clans: Clan[], leaderId: string) {
  for (const clan of clans) {
    const leader = clan.leaders.find(l => l.id === leaderId);
    if (leader) return { clan, leader };
  }
  return null;
}

/**
 * Phase 4, Chunk P4-D — backfills a pre-Basilica PrepRecord (the old flat
 * {totalStrength, actionsUsed}) into the sectioned shape at load time. A
 * save already on the new shape passes through unchanged (the `logos`
 * check below is false for it, since it already has the field).
 */
function normalizePlayerPrep(prep: any): TrialState['playerPrep'] {
  if (prep && typeof prep.logos === 'number') return prep;
  return {
    logos: prep?.totalStrength ?? 0,
    pathos: 0,
    ethos: 0,
    actionsUsed: prep?.actionsUsed ?? [],
    witnesses: [],
    bribedClanIds: [],
    praetorBribed: false,
  };
}

/**
 * Phase 4, Chunk P4-F — a save written before a LEGACY_DEFINITIONS entry
 * existed (e.g. this chunk's prosecutions_won/magistrates_convicted) has a
 * legacyObjectives array missing that entry entirely; incrementLegacy's
 * `.map` silently no-ops on an id it can't find, so without this backfill
 * the milestone would just never track for that save (design invariant 9).
 */
function backfillLegacyObjectives(objectives: GameState['legacyObjectives']): GameState['legacyObjectives'] {
  const have = new Set((objectives ?? []).map(o => o.definitionId));
  const missing = LEGACY_DEFINITIONS
    .filter(def => !have.has(def.id))
    .map(def => ({ definitionId: def.id, currentValue: 0, milestonesReached: [] as number[] }));
  return missing.length === 0 ? (objectives ?? []) : [...(objectives ?? []), ...missing];
}

/**
 * Phase 4, Chunk P4-E — shared by answerTrialBeat (last beat) and
 * fastResolveTrialSession: once a trial's session has no more beats to
 * answer, compute the deterministic verdict + apply every consequence via
 * trialEngine.resolveTrialOutcome (the exact logic turnSequencer.ts used to
 * run inline before trial day became interactive), then merge the result
 * (plus any calumnia counter-suit) back into `trials`.
 */
function concludeTrialSession(s: GameState, trial: TrialState): Partial<GameState> {
  const opponentFound = findOpponentLeader(trial, s.clans);
  const npcPerformance = computeNpcPerformance(traitIds(opponentFound?.leader));
  const playerPerformance = Math.max(
    -BALANCE.trials.performanceCap,
    Math.min(BALANCE.trials.performanceCap, trial.session?.performanceSoFar ?? 0)
  );

  const result = resolveTrialOutcome(
    s, trial, opponentFound, playerPerformance, npcPerformance,
    deriveRng(s.rngSeed, s.turnNumber, `action:trial:${trialRngKey(trial)}`),
  );
  const others = s.trials.filter(t => t.id !== trial.id);

  return {
    ...result.state,
    trials: [...others, result.trial, ...(result.counterSuit ? [result.counterSuit] : [])],
    log: [...result.state.log, ...result.events.map(e => mkLog(turnLabel(result.state), e, 'neutral'))],
  };
}

// ── Chunk 1B helper ───────────────────────────────────────────────────────────

/**
 * Recompute derived boolean flags that depend on live state slices.
 * Called at the end of takeOfficeAction and any other action that changes
 * cities, family troops, bills, or npcConsul.
 */
function recomputeComputedFlags(s: GameState): Partial<GameState> {
  return {
    activeCampaignExists: s.cities.some(p => p.activeCampaign !== null),
    familyHasTroops: s.family.some(
      c => (c.raisedLegions?.length ?? 0) > 0 || (c.veterans?.length ?? 0) > 0,
    ),
    anyCityHasRoads: s.cities.some(
      p => ((p as any).infrastructureRating ?? 0) >= 30,
    ),
    triumphBillInQueue: s.bills.some(b => b.id.startsWith('triumph-')),
    npcConsulExists: s.npcConsul !== null,
  };
}

/** The name a battle in this region is known by. */
const regionName = (id: string) => REGIONS.find(r => r.id === id)?.name ?? id;

/** The spoils a victory earns, or null if it was not great enough or no family
 *  member led the winning army. */
function victorySpoils(
  s: GameState, commanderId: string | null | undefined, tier: 'crushing' | 'clear' | 'marginal', regionId: string,
) {
  const commander = s.family.find(c => c.id === commanderId);
  if (!commander || !earnsSpoils(tier)) return null;
  return awardSpoils(s.house, regionName(regionId), commander.name, s.turnNumber);
}

/** Puts what a package choice led to into the store. */
function applyPackageStep(
  { patch, addClient, removeClient }: import('../engine/packageStep').PackageStep,
  set: (partial: Partial<GameState> | ((s: GameState) => Partial<GameState>)) => void,
  get: () => { removeClient: (id: string) => void },
) {
  set(patch);
  if (addClient) set(s => ({ clients: [...s.clients, addClient] }));
  if (removeClient) get().removeClient(removeClient);
}

/** A saved event as the game now knows it. */
const toCurrentEvent = (e: EventInstance): EventInstance =>
  FORMER_EVENTS[e.defId] ? { ...e, ...FORMER_EVENTS[e.defId] } : e;

/** The starting son and daughter were once saved with no parents, and so did
 *  not grow as children born in play do. */
const backfillParents = (family: Character[]): Character[] => family.map(c => (
  (c.id === 'npc-son' || c.id === 'npc-daughter') && !c.parentIds
    ? { ...c, parentIds: ['pc-1', 'npc-wife'] }
    : c
));

type StoreUpdate = Partial<GameState & GameActions>
  | ((s: GameState & GameActions) => Partial<GameState & GameActions>);

/** Whatever is written, each relative is left holding the staff who serve them,
 *  so that their skill bonuses are never out of date. */
const attending = (update: StoreUpdate) => (s: GameState & GameActions) => {
  const patch = typeof update === 'function' ? update(s) : update;
  if (patch === s) return s;
  const next = { ...s, ...patch };
  const staff = next.staff ?? [];
  const posted = syncStaffPosts(staff, next.commands ?? []);
  const family = attendFamily(next.family, posted.staff);
  const moved = posted.staff !== staff;
  const freed = next.commands !== undefined && posted.commands !== next.commands;
  if (family === next.family && !moved && !freed) return patch;
  return {
    ...patch, family,
    ...(moved ? { staff: posted.staff } : {}),
    ...(freed ? { commands: posted.commands } : {}),
  };
};

export const useGameStore = create<GameState & GameActions>()((rawSet, get, api) => {
  const set = (update: StoreUpdate) => rawSet(attending(update));
  const rawSetState = api.setState;
  api.setState = (update, replace) => rawSetState(attending(update), replace);
  /** Seeded RNG for a chance outcome of a player action: reloading a save gives
   *  the same result, a repeat of the same action rolls afresh, and doing
   *  something else first does not change it. */
  const actionRng = (key: string): RngFn => {
    const { rngSeed, turnNumber, rngDraws } = get();
    const draw = rngDraws[key] ?? 0;
    set({ rngDraws: { ...rngDraws, [key]: draw + 1 } });
    return deriveRng(rngSeed, turnNumber, `action:${key}:${draw}`);
  };
  // Keys must survive a reload: build them from what the action is about, never
  // from an id stamped with the clock (bills, trials, armies, wars).

  /** actionRng for an action that may be blocked or never roll: the draw is
   *  only counted if something is actually rolled. */
  const lazyActionRng = (key: string): RngFn => {
    let rng: RngFn | undefined;
    return () => (rng ??= actionRng(key))();
  };

  /** True when an omen stops the decision here: it has appeared and waits for
   *  the player's answer, or was heeded earlier this season. */
  const omenInterrupts = (action: OmenAction): boolean => {
    const s = get();
    const key = omenKey(action);
    if (omenHeeded(s, key)) return true;
    const omen = omenFor(s.rngSeed, s.turnNumber, key);
    if (!omen || omenAnswered(s, key)) return false;
    set({
      ...receiveOmen(s, omen, omenParties(s, action)),
      pendingOmen: { omen, action },
    });
    return true;
  };

  /** Makes the match. */
  const beginMarriage = (leaderId: string, relativeId: string) => {
    const s = get();
    if (s.fides < BALANCE.diplomacy.arrangeMarriageFidesCost) return;
    const found = findClanAndLeader(s.clans, leaderId);
    const relative = marriageCandidates(s).find(c => c.id === relativeId);
    if (!found || !relative) return;
    const rawPartner = proposedPartner(s, found.clan, leaderId, relative);
    // Only a wife who joins the house needs a portrait.
    const leaving = leavesTheHouse(relative);
    const portrait = leaving
      ? null
      : portraitAssets.assignVariant('house', 'f', s.portraitVariantCycles, actionRng(`marriage:portrait:${relativeId}`));
    const partner = portrait ? { ...rawPartner, portraitVariant: portrait.variant } : rawPartner;
    const label = turnLabel(s);
    const relationshipDelta = BALANCE.diplomacy.arrangeMarriageRelationshipGain;
    const clanTotalVotes = found.clan.leaders.reduce((sum, l) => sum + l.votes, 0);
    const repDelta = computeReputationDelta(relationshipDelta, found.leader.votes, clanTotalVotes);
    set({
      fides: s.fides - BALANCE.diplomacy.arrangeMarriageFidesCost,
      clans: s.clans.map((clan) => ({
        ...clan,
        leaders: clan.leaders.map((l) =>
          l.id === leaderId ? { ...changeRegard(l, relationshipDelta, 'A marriage between your houses', s.turnNumber), married: true } : l
        ),
      })),
      family: marry(actedFor(s.family, relativeId, 'marriage', s.turnNumber), relative, partner, found.clan.id),
      portraitVariantCycles: portrait?.cycles ?? s.portraitVariantCycles,
      log: [...s.log, mkLog(
        label,
        leaving
          ? `${relative.name} marries ${partner.name} and leaves for the house of ${found.clan.name}.`
          : `${relative.name} marries ${partner.name} of ${found.clan.name}, who joins the household.`,
        'good',
      )],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: BALANCE.diplomacy.arrangeMarriageFidesCost }),
    });
    get().adjustClanReputation(found.clan.id, repDelta, found.clan.name);
  };

  const beginAbstractBattle = (engagementId: string) => {
    const s = get();
    const engagement = s.pendingEngagements.find(e => e.id === engagementId);
    if (!engagement) return;

    let result = resolveEngagement(
      engagement, s.armies, s.theatre, s.family, s.clans,
      actionRng(`engagement:${engagement.regionId}`),
    );
    const label = turnLabel(s);
    const playerId = s.family.find(c => c.isPlayer)?.id ?? '';

    let { family, flags, pendingEvents, pendingSuccession, cadetBranch, pendingEpilogue, honouredDead } = s;
    const fateNotes: string[] = [];
    for (const roll of result.commanderFateRolls) {
      const fate = applyCommanderFate(
        roll.characterId, roll.result,
        { family, flags, pendingEvents, pendingSuccession, cadetBranch, pendingEpilogue, honouredDead },
        { turnNumber: s.turnNumber, playerCharacterId: playerId, heldOffices: s.heldOffices, gensName: s.gensName, rng: actionRng(`fate:${roll.characterId}`) },
      );
      family = fate.slice.family;
      flags = fate.slice.flags;
      pendingEvents = fate.slice.pendingEvents;
      pendingSuccession = fate.slice.pendingSuccession;
      cadetBranch = fate.slice.cadetBranch;
      pendingEpilogue = fate.slice.pendingEpilogue;
      honouredDead = fate.slice.honouredDead;
      fateNotes.push(...fate.ledgerNotes);
    }

    // Chunk C9 — this engagement may have resolved LATER than the season it
    // was created in (the interstitial waited on the player), so the season's
    // one-shot momentum/warScore pass (campaignResolver step 8) already ran
    // without it. Feed this battle's result in now, at the moment it actually
    // resolves.
    let wars = s.wars;
    let award: ReturnType<typeof victorySpoils> = null;
    const battleEntry = result.logEntries.find(
      (e): e is Extract<CampaignLogEntry, { type: 'battle' }> => e.type === 'battle',
    );
    if (battleEntry) {
      const attackerArmy = s.armies.find(a => a.id === engagement.attackerArmyId);
      const defenderArmy = s.armies.find(a => a.id === engagement.defenderArmyId);
      const winnerArmy = battleEntry.winnerArmyId === attackerArmy?.id ? attackerArmy : defenderArmy;
      award = victorySpoils(s, winnerArmy?.commanderId, battleEntry.tier, engagement.regionId);
      if (award) fateNotes.push(award.report);
      if (winnerArmy) {
        wars = applyDeferredBattleToWarStanding(
          s.wars, result.armies, s.cities, armyPowerOf(winnerArmy.owner), battleEntry.tier,
        );
      }
    }

    set({
      ...(award && { house: award.house, lifetimeDignitas: s.lifetimeDignitas + award.dignitasGained }),
      armies: result.armies,
      family, flags, pendingEvents, pendingSuccession, cadetBranch, pendingEpilogue, honouredDead,
      pendingEngagements: s.pendingEngagements.filter(e => e.id !== engagementId),
      log: [...s.log, ...[...result.logEntries.map(e => e.text), ...fateNotes].map(text => mkLog(label, text, 'neutral'))],
      wars,
    });
  };

  const beginTakeTheField = (engagementId: string) => {
    const s = get();
    const engagement = s.pendingEngagements.find(e => e.id === engagementId);
    if (!engagement) return;
    const player = s.family.find(c => c.isPlayer);
    if (!player) return;

    const attackerArmy = s.armies.find(a => a.id === engagement.attackerArmyId);
    const defenderArmy = s.armies.find(a => a.id === engagement.defenderArmyId);
    if (!attackerArmy || !defenderArmy) return;
    // Every pendingEngagements entry is rome(player/rome_state) vs. carthage —
    // C7's own gate never lets a rome_rival-vs-carthage (NPC-vs-NPC) fight
    // reach this list. See campaignResolver.ts's header comment.
    const romeIsAttacker = attackerArmy.owner !== 'carthage';
    let romeArmy = romeIsAttacker ? attackerArmy : defenderArmy;
    const enemyArmy = romeIsAttacker ? defenderArmy : attackerArmy;

    // A leaderless Rome-side army has no one to draw a stratagem hand or
    // roster martial for — auto-assign the paterfamilias (permanently; this
    // mirrors "you sent someone, they now lead" rather than a one-battle
    // stand-in). "Trust the Legate" has no such fallback since there's no
    // legate to trust — see EngagementInterstitial.tsx's own gating.
    if (!romeArmy.commanderId) {
      romeArmy = { ...romeArmy, commanderId: player.id };
    }

    const region = REGIONS.find(r => r.id === engagement.regionId);
    const terrain = BALANCE.battle.terrains[region?.terrainId ?? 'open_plain'] ?? BALANCE.battle.terrains.open_plain;
    const seed = Math.floor(actionRng(`battle:${engagement.regionId}`)() * 1e9);

    // battleEngine.ts has no native fatigue concept (verified — grep turned
    // up nothing) — a fatigued Army (C5's forced march) applies its penalty
    // here, pre-deployment, as a flat strength scale-down, reusing the SAME
    // constant the abstract path multiplies POWER by (BALANCE.campaign.abstract
    // .fatiguePenaltyMult) for consistency between the two paths, even
    // though the mechanism differs (there's no single shared "power" number
    // in a real tactical battle to scale instead).
    const projectUnits = (army: Army, strengthMult: number) => army.units.map(u => {
      const battleUnit = armyUnitToBattleUnit(u);
      return strengthMult === 1
        ? battleUnit
        : { ...battleUnit, strength: Math.round(battleUnit.strength * strengthMult) };
    });
    const surpriseHeld: Record<string, number> = {};
    // A raid order that ran into a garrison escalates into this same "Take
    // the Field" path (campaignResolver's move loop, Engagement.raiding): the
    // defender, whichever side that is, is caught flat-footed unless its
    // scouts are out. Scaled pre-deployment like fatigue, since battleEngine
    // has no "surprise" concept either, but noted in `surpriseHeld` to be
    // given back afterwards, which fatigue's share is not.
    const deploy = (army: Army, strengthMult: number) => {
      const ready = projectUnits(army, strengthMult);
      if (!engagement.raiding || army.id !== engagement.defenderArmyId || army.scouted) return ready;
      const caught = projectUnits(army, strengthMult * BALANCE.campaign.abstract.raidSurpriseDefenderPenaltyMult);
      caught.forEach((u, i) => { surpriseHeld[u.id] = ready[i].strength - u.strength; });
      return caught;
    };
    const fatigueMult = romeArmy.fatigued ? BALANCE.campaign.abstract.fatiguePenaltyMult : 1;
    const romeUnits = deploy(romeArmy, fatigueMult);
    const captains = battleCaptains(s, romeArmy.commanderId!);
    const romeRoster: Record<string, number> = {};
    const romeCommanderCharacter = s.family.find(c => c.id === romeArmy.commanderId);
    // A plan laid in camp counts as martial here as it does when delegated.
    const commanderMartial = effectiveSkill(romeCommanderCharacter, 'martial') + planBonus(romeArmy);
    if (romeCommanderCharacter) romeRoster[romeCommanderCharacter.id] = commanderMartial;
    for (const c of captains) romeRoster[c.characterId] = c.martial;
    const romeHand = drawStratagemHand(commanderMartial, romeUnits, terrain, makeSeededRng(seed ^ 0x51ed270b));

    const generalProfile = profileForCarthageArmy(enemyArmy);
    const enemyUnits = deploy(enemyArmy, 1);
    const enemyHand = drawStratagemHand(generalProfile.martial, enemyUnits, terrain, makeSeededRng(seed ^ 0x2545f491));
    const aiDeployment = chooseDeployment(generalProfile, enemyUnits, terrain, enemyHand, makeSeededRng(seed ^ 0x9e3779b9));

    const attackerInput: DeploySideInput = {
      label: romeArmy.name,
      deployment: buildDefaultDeployment(romeUnits),
      commanderId: romeArmy.commanderId,
      roster: { martialById: romeRoster },
      stratagemHand: romeHand,
    };
    const defenderInput: DeploySideInput = {
      label: `Carthage (${generalProfile.name} ${generalProfile.epithet})`,
      deployment: aiDeployment.deployment,
      commanderId: aiDeployment.commanderId,
      roster: aiDeployment.roster,
      generalProfileId: generalProfile.id,
      stratagemHand: enemyHand,
    };

    const bridgeCtx: CampaignBattleBridgeContext = {
      engagementId,
      regionId: engagement.regionId,
      romeArmyId: romeArmy.id,
      enemyArmyId: enemyArmy.id,
      romeIsCampaignAttacker: romeIsAttacker,
      enemyFieldedElephants: enemyArmy.units.some(u => u.unitClass === 'elephant'),
      turnNumber: s.turnNumber,
      surpriseHeld,
    };

    set({
      armies: s.armies.map(a => a.id === romeArmy.id ? romeArmy : a),
      activeBattleSetup: { attackerInput, defenderInput, terrain, seed, bridgeCtx },
    });
  };

  const beginMarch = (armyId: string, destinationRegionId: RegionId, forcedMarch: boolean, raiding: boolean) => {
    const s = get();
    const army = s.armies.find(a => a.id === armyId);
    if (!army || (army.owner !== 'player' && army.owner !== 'rome_state')) return;

    const order = buildMovementOrder(army, s.armies, s.theatre, s.seasonIndex, destinationRegionId, forcedMarch, raiding);
    if (!order) return;

    const label = turnLabel(s);
    const verb = order.raiding ? 'raids toward' : order.intent === 'attack' ? 'marches to attack' : 'marches for';
    set({
      armies: s.armies.map(a => a.id === armyId ? { ...a, ordersThisSeason: order } : a),
      log: [...s.log, mkLog(label, `${army.name} ${verb} ${destinationRegionId}.${forcedMarch ? ' (forced march)' : ''}`, 'neutral')],
    });
  };

  const beginCampaign = (provinceId: string, type: CampaignState['type'], volunteerId?: string) => {
    const s = get();
    const city = s.cities.find(p => p.id === provinceId);
    if (!city || city.activeCampaign) return;
    const commanderCharacterId = campaignGoers(s, provinceId).commander?.id ?? null;

    const newCampaign: CampaignState = {
      id:                `campaign-${Date.now()}`,
      provinceId,
      type,
      commanderCharacterId,
      campaignProgress:  0,
      enemyStrength:     50,
      turnsElapsed:      0,
      localSupportBonus: city.localSupport >= 40,
      resolved:          false,
      outcome:           null,
    };

    const label = turnLabel(s);
    set({
      family: actedFor(s.family, commanderCharacterId, 'command', s.turnNumber),
      cities: s.cities.map(p =>
        p.id === provinceId ? { ...p, activeCampaign: newCampaign } : p
      ),
      log: [...s.log, mkLog(
        label,
        `${type.replace(/_/g, ' ')} campaign begins in ${provinceId.replace(/_/g, ' ')}.`,
        'neutral',
      )],
      ...bumpActions(s),
    });
    if (volunteerId) get().volunteerOfficer(provinceId, volunteerId);
  };

  /** Puts a man forward, once everything that could stop him has been passed. */
  const beginCandidacy = (characterId: string, officeId: OfficeId) => {
    const s = get();
    const character = s.family.find(c => c.id === characterId);
    if (!character) return;
    const label = turnLabel(s);
    // The plebs vote with the other assemblies, in Winter (processSeason).
    if (officeId === 'tribune') {
      set({
        tribuneCandidateId: characterId,
        campaignEfforts: clearEffort(s, 'tribune').campaignEfforts,
        log: [...s.log, mkLog(label,
          `${character.name} declares candidacy for Tribune of the Plebs. The Concilium Plebis votes in Winter.`,
          'neutral')],
      });
      return;
    }
    set({
      campaigning: officeId,
      campaigningCharacterId: characterId,
      electionRivals: generateRivals(officeId, s),
      campaignVotes: {},
      campaignEfforts: clearEffort(s, 'magistracy').campaignEfforts,
      log: [...s.log, mkLog(label, character.isPlayer
        ? `Campaign for ${officeId} declared.`
        : `Family member declared campaign for ${officeId}.`, 'neutral')],
    });
  };

  /** Consequences that live in code, keyed by event and choice id. Where the
   *  event is a package, list it in data/codeEvents so lint keeps its choices. */
  const applyCodeConsequences = (defId: string, choiceId: string) => {
    // ── Phase 4, Chunk P4-B — NPC secret demand: comply/defy ────────────────
    // Demand events carry only their wording
    // per instance; pendingSecretDemand supplies the rest (see
    // models/secret.ts's PendingSecretDemand doc comment).
    if (
      (defId === 'evt-secret-demand-leverage' || defId === 'evt-secret-demand-extortion') &&
      (choiceId === 'comply' || choiceId === 'defy')
    ) {
      const curr = get();
      if (curr.pendingSecretDemand) {
        const { patch, logMsg } = resolveSecretDemand(curr, curr.pendingSecretDemand, choiceId);
        const label = turnLabel(curr);
        set({
          ...patch,
          pendingSecretDemand: null,
          log: [...curr.log, mkLog(label, logMsg, 'neutral')],
        });
      }
    }

    // ── Phase 4, Chunk P4-G — the Claudius arc ──────────────────────────────
    // 'defy' only turns the package to its 'charge' card — pendingSecretDemand
    // deliberately stays set so that card's answer (below) can still read it.
    if (defId === 'evt-claud-01') {
      const curr = get();
      const label = turnLabel(curr);
      if (choiceId === 'comply' && curr.pendingSecretDemand) {
        const { patch, logMsg } = resolveSecretDemand(curr, curr.pendingSecretDemand, 'comply');
        set({
          ...patch,
          pendingSecretDemand: null,
          log: [...curr.log, mkLog(label, logMsg, 'neutral')],
        });
      } else if (choiceId === 'wait') {
        set({
          pendingSecretDemand: null,
          claudiusPatience: BALANCE.secrets.claudius.patienceSeasons,
          log: [...curr.log, mkLog(label, 'You buy a season\'s silence — no more.', 'neutral')],
        });
      }
    }

    if (defId === 'evt-claud-01' && choiceId === 'so-be-it') {
      const curr = get();
      const { patch, logMsg } = resolveClaudiusDefiance(curr);
      set({
        ...patch,
        log: [...curr.log, mkLog(turnLabel(curr), logMsg, 'bad')],
      });
    }
  };

  /** A move made for a race before its count, logged with what came of it. */
  const runCampaignMove = (
    race: ContestId,
    move: (s: GameState) => { state: GameState; outcome: string; success?: boolean } | null,
  ) => {
    const s = get();
    // A move on a question needs the block that opens bills; one in an election does not.
    const question = billOfContest(s.bills, race);
    if (question && questionClosed(s, question)) return;
    const result = move(s);
    if (!result) return;
    const tone = result.success === undefined ? 'neutral' : result.success ? 'good' : 'bad';
    set({
      ...result.state,
      ...(question ? { senateActed: true } : {}),
      // A move spent on a question holds the house to the side it was made for.
      bills: result.state.bills.map(b => (sideFixed(result.state, b.id) && !b.playerSide
        ? { ...b, playerSide: sideOf(b) ?? undefined }
        : b)),
      // The move's roll was counted after `s` was read.
      rngDraws: get().rngDraws,
      ...bumpSpend(s, { denarii: s.denarii - result.state.denarii }),
      log: [...s.log, mkLog(turnLabel(s), result.outcome, tone)],
      ...bumpActions(s),
    });
  };

  return {
  ...INITIAL_STATE,

  // ─── Turn ────────────────────────────────────────────────────────────────────

  proposeRepeal: (lawId) => {
    const s = get();
    if (s.fides < 10) return;
    const law = (s.activeLaws ?? []).find(l => l.billId === lawId);
    if (!law || !law.repealable) return;
    const repealAlreadyActive = s.bills.some(b => b.type === 'repeal' && b.repeals === lawId);
    if (repealAlreadyActive) return;
    const { buildRepealBill } = require('../data/billTemplates');
    const repealBill = buildRepealBill(law);
    if (failedThisYear(s, repealBill.name)) return;
    const label = turnLabel(s);
    set({
      fides: s.fides - 10,
      bills: [...s.bills, repealBill],
      log: [...s.log, mkLog(label, `Abrogatio proposed: ${law.name}.`, 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: 10 }),
    });
  },

  expireLaw: (lawId) => {
    set(s => ({
      activeLaws: (s.activeLaws ?? []).filter(l => l.billId !== lawId),
    }));
  },

  startGame: (startId = 'standard', mode = 'senator', difficulty = 'aequus') => {
    const { START_DEFINITIONS } = require('../data/startDefinitions');
    const startDef = (START_DEFINITIONS as any[]).find((d: any) => d.id === startId);

    let pendingGameStart: import('./gameStore').GameState['pendingEvents'] = [];

    // Family, resources, reputations and gens identity for this start; the
    // standard start sets only its rank.
    const stateOverrides = (startDef?.stateOverrides ?? {}) as Partial<GameState>;
    const gensPlural = (stateOverrides.gensPlural as string | undefined) ?? INITIAL_STATE.gensPlural;
    const gensName   = (stateOverrides.gensName   as string | undefined) ?? INITIAL_STATE.gensName;

    // portrait-fixes.md Chunk 6 — starting clan leaders and any non-bespoke-
    // override family member (alt starts never override clans — verified in
    // data/startDefinitions.ts — but family can) get a real archetype
    // variant assigned once, here, at game creation.
    const rngSeed = newRunSeed();
    const baseClans  = (stateOverrides.clans as Clan[] | undefined) ?? INITIAL_STATE.clans;
    const baseFamily = (stateOverrides.family as Character[] | undefined) ?? INITIAL_STATE.family;
    const { clans: portraitClans, family: portraitFamily, cycles: portraitVariantCycles } =
      assignStartingPortraitVariants(baseClans, baseFamily, deriveRng(rngSeed, 0, 'portraits'));
    const { clans: startingClans, family: startingFamily } =
      assignAmbitions(portraitFamily, portraitClans, rngSeed, {
        ...INITIAL_STATE, family: portraitFamily,
      });

    set({
      ...INITIAL_STATE,
      ...stateOverrides,
      difficulty,
      rngSeed,
      gameStarted: true,
      debugMode: mode === 'debug',
      startId: startId as StartId,
      pendingEvents: pendingGameStart,
      lastActiveAt: Date.now(),
      log: [mkLog('264 BC · Spring', `The ${gensPlural} begin their ascent.`, 'neutral')],
      // P3-D — generated once per run, every start.
      cadetBranch: generateCadet(gensName, deriveRng(rngSeed, 0, 'cadet')),
      clans: startingClans,
      family: startingFamily,
      portraitVariantCycles,
    });
  },

  endSeason: () => {
    const s = get();
    const { nextState, events, blockResults, censors, traits, staffPay } = processSeason(s);
    const seasonEvents = [...events];

    let finalState = nextState;

    // Chunk 1B: assign NPC co-consul when player wins the Consul election
    const playerJustBecameConsul =
      !familyHolds(s.family, 'consul') &&
      familyHolds(finalState.family, 'consul') &&
      !finalState.npcConsul;
    if (playerJustBecameConsul) {
      const { assignNpcConsul } = require('../engine/npcConsulEngine');
      const npcPatch = assignNpcConsul(finalState);
      finalState = { ...finalState, ...npcPatch };
    }

    // ── P1-D: season ledger ──────────────────────────────────────────────────
    // Diff is computed against the pre-season snapshot `s` and the fully
    // post-processed `finalState` (after NPC consul, Tribune election, etc.).
    const paterBefore = s.family.find(c => c.isPlayer);
    const paterAfter = finalState.family.find(c => c.id === paterBefore?.id);

    let ledger: SeasonLedger = {
      turnNumber:  s.turnNumber,
      seasonLabel: `${Math.abs(s.year)} BC · ${SEASON_NAMES[s.seasonIndex]}`,
      year:        s.year,
      resourceDeltas: {
        fides:            finalState.fides            - s.fides,
        denarii:          finalState.denarii          - s.denarii,
        imperium:         finalState.imperium         - s.imperium,
        lifetimeDignitas: finalState.lifetimeDignitas - s.lifetimeDignitas,
      },
      crisisDeltas: {
        war:          finalState.crisis.war.level          - s.crisis.war.level,
        unrest:       finalState.crisis.unrest.level       - s.crisis.unrest.level,
        constitution: finalState.crisis.constitution.level - s.crisis.constitution.level,
        economy:      finalState.crisis.economy.level      - s.crisis.economy.level,
      },
      romeDeltas: {
        stability: finalState.rome.stability - s.rome.stability,
        plebs:     finalState.rome.plebs     - s.rome.plebs,
        treasury:  finalState.rome.treasury  - s.rome.treasury,
      },
      // The censors' and traits' lines have their own places in the ledger.
      headlines: seasonEvents.filter(e => !censors.includes(e) && !traits.includes(e)).slice(0, 5),
      blocks: blockResults,
      ...(paterAfter ? { strain: { before: paterBefore!.strain ?? 0, after: paterAfter.strain ?? 0 } } : {}),
      censors,
      traits,
      ...(staffPay ? { staffPay } : {}),
      earnedLaurels: [], // patched below, after epilogue detection (P5-F)
    };

    // ── P2-A: season telemetry snapshot ─────────────────────────────────────
    // fidesIncome/denariiIncome are derived (net change + tracked spend), not
    // separately measured gross figures — sufficient for P2-E pace tuning.
    const completedSeasonStats: SeasonStats = {
      turnNumber:        s.turnNumber,
      durationSec:        Math.round((Date.now() - s.seasonStartedAt) / 1000),
      meaningfulActions:  s.actionsThisSeason,
      fidesIncome:        Math.max(0, (finalState.fides - s.fides) + s.fidesSpentThisSeason),
      fidesSpent:         s.fidesSpentThisSeason,
      denariiIncome:      Math.max(0, (finalState.denarii - s.denarii) + s.denariiSpentThisSeason),
      denariiSpent:       s.denariiSpentThisSeason,
      patronTierAtEnd:    finalState.patronTier,
    };
    const seasonStatsHistory = [...s.seasonStatsHistory, completedSeasonStats].slice(-40);

    // ── Phase 3, Chunk P3-E — epilogue detection ─────────────────────────────
    // pendingEpilogue can be set by warEngine.ts (victory/exhaustion/humbled),
    // inheritanceEngine.ts's extinction path (gens_ends), or turnSequencer.ts's
    // Crisis-100 check (republic_falls) — all upstream of this point, inside
    // processSeason. This is the single place that turns that signal into an
    // actual AncestorRecord, exactly once (guarded on !runFinished so a save
    // reload or an extra endSeason call never double-records the same run).
    if (finalState.pendingEpilogue && !finalState.runFinished) {
      const { buildAncestorRecord } = require('../engine/epilogueEngine');
      const { appendAncestorRecord } = require('./ancestorStore');
      const record = buildAncestorRecord(finalState, finalState.pendingEpilogue);
      finalState = { ...finalState, runFinished: true, currentEpilogueRecord: record };
      appendAncestorRecord(record).catch((e: Error) =>
        console.warn('[P3-E] Hall of Ancestors write failed:', e)
      );
    }

    // ── Phase 5, Chunk P5-F — Laurel evaluation ──────────────────────────────
    // One call covers both of the plan's logical call sites: state predicates
    // are always checked, and outcome predicates (victoria-punica/pax-fessa/
    // roma-humilis) additionally fire when this same endSeason call just
    // wrote finalState.currentEpilogueRecord above. Nothing mechanical is
    // granted (design invariant 3) — this only feeds the ledger line and the
    // cross-run Laurels store.
    const { getCachedEarnedIds, recordEarnedAchievements } = require('./achievementStore');
    const newlyEarnedLaurels = evaluateAchievements(
      finalState,
      getCachedEarnedIds(),
      finalState.currentEpilogueRecord ?? undefined
    );
    if (newlyEarnedLaurels.length > 0) {
      ledger = { ...ledger, earnedLaurels: newlyEarnedLaurels };
      recordEarnedAchievements(newlyEarnedLaurels).catch((e: Error) =>
        console.warn('[P5-F] Laurel write failed:', e)
      );
    }

    // Next season is pre-filled with this one's choices, less any that are
    // no longer possible.
    const carried = reconcilePlan(s, s.seasonPlan);
    // With the pater dead and no heir yet chosen there is nobody to check the
    // plan against, so it is left for the heir.
    const prefill = finalState.pendingSuccession
      ? { plan: carried.plan, cleared: {} }
      : reconcilePlan(finalState, carried.plan);

    const nextEvent       = finalState.pendingEvents[0] ?? null;
    const remainingPending = finalState.pendingEvents.slice(1);
    set({
      ...finalState,
      activeEvent:            nextEvent,
      pendingEvents:          remainingPending,
      seasonOverlayVisible:   true,
      voteCountPending:       finalState.voteResults.some(wasVoted),
      seasonOverlayEvents:    seasonEvents,
      lastSeasonLedger:       ledger,
      lastActiveAt:           Date.now(),
      seasonStartedAt:        Date.now(),
      actionsThisSeason:      0,
      fidesSpentThisSeason:   0,
      denariiSpentThisSeason: 0,
      seasonStatsHistory,
      trainedThisSeason:      [],
      senateActed:            false,
      seasonPlan:             prefill.plan,
      lastSeasonPlan:         carried.plan,
      planNotices:            { ...carried.cleared, ...prefill.cleared },
      rngDraws:               {},
      omensAnswered:          [],
      pendingOmen:            null,
    });

    // Autosave — async, non-fatal. UI-only fields stripped inside saveLoad.save().
    const { saveProvider: sp } = require('../state/saveLoad');
    sp.save(get()).catch((e: Error) => console.warn('[P1-D] Autosave failed:', e));
  },

  dismissSeasonOverlay: () => set({ seasonOverlayVisible: false, seasonOverlayEvents: [], voteCountPending: false }),
  finishVoteCount: () => set({ voteCountPending: false }),

  runIdleSeasons: (n) => {
    const { getEventPackage } = require('../engine/eventEngine') as typeof import('../engine/eventEngine');
    const { viewCard, runContext } = require('../engine/cardRunner') as typeof import('../engine/cardRunner');
    const { caseStateOf } = require('../engine/caseState') as typeof import('../engine/caseState');
    const notes: string[] = [];
    let seasonsCompleted = 0;

    for (let i = 0; i < n; i++) {
      if (get().runFinished) break;

      get().endSeason();
      seasonsCompleted++;

      // Drain any chain of events (a resolved choice can queue a follow-up
      // via a next card or nextEvent:) with the first guaranteed choice —
      // deterministic, matching P5-A's spec exactly. Falls back to the
      // first choice if every choice on a given event rolls a skill check.
      // The guard exists only to keep a malformed event (a branching cycle)
      // from hanging the whole run — it should never actually trip.
      let guard = 0;
      // A hub comes back round, so prefer what has not been tried yet.
      const taken = new Set<string>();
      while (get().activeEvent && guard < 20) {
        guard++;
        const active = get().activeEvent!;
        const pkg = getEventPackage(active.defId);
        const card = pkg && viewCard(pkg, active.cardId, get(), active.cast, caseStateOf(pkg, active, get().rngSeed),
          runContext(pkg, active, get().family));
        const open = card?.choices.filter((c: ChoiceView) => !c.locked) ?? [];
        const key = (c: ChoiceView) => `${active.defId}:${active.cardId}:${c.id}`;
        const fresh = open.filter((c: ChoiceView) => !taken.has(key(c)));
        const from = fresh.length ? fresh : open;
        const pick = from.find((c: ChoiceView) => c.odds === undefined) ?? from[0];
        if (!pick) {
          set({ activeEvent: null });
          break;
        }
        taken.add(key(pick));
        get().resolveEvent(pick.id);
      }
      if (guard >= 20) notes.push(`season ${i + 1}: an event chain didn't terminate within ${guard} steps — check for a branching cycle`);

      // Trial beats aren't event choices — a trial that entered 'in_session'
      // this season needs its own driver.
      for (const trial of get().trials) {
        if (trial.status === 'in_session') get().fastResolveTrialSession(trial.id);
      }

      // Birth naming — accept the suggested name rather than blocking.
      const pendingBirth = get().pendingBirthNaming;
      if (pendingBirth) get().confirmBirthNaming(pendingBirth.suggestedName);

      // Campaign Map plan, Chunk C7 — a pending engagement (EngagementInterstitial's
      // full-screen Modal in the real app) needs its own driver here too, same
      // reasoning as the trial-session loop above: it isn't an event choice and
      // would otherwise leave this runner stuck. Resolves via the same
      // abstract-battle math as Trust the Legate, with no omen to wait on.
      let guardEngagements = 0;
      while (get().pendingEngagements.length > 0 && guardEngagements < 20) {
        guardEngagements++;
        beginAbstractBattle(get().pendingEngagements[0].id);
      }
      if (guardEngagements >= 20) notes.push(`season ${i + 1}: pendingEngagements didn't drain within ${guardEngagements} steps`);

      // Keep the loop's state clean for the next iteration (and for
      // whatever screen is open once the runner finishes).
      get().dismissCampaignLog();
      get().dismissSeasonOverlay();
    }

    return { seasonsCompleted, stuckReason: notes.length > 0 ? notes.join('; ') : null };
  },

  returnToStartMenu: () => set({ gameStarted: false }),

  enterEndlessMode: (personalArmyDecisions) => {
    const s = get();
    const label = turnLabel(s);
    const notes: string[] = [];
    let family = s.family;

    for (const army of s.armies) {
      if (army.owner === 'rome_state') {
        notes.push(`${army.name} stands down honorably as Rome secures Sicily.`);
        continue;
      }
      if (army.owner === 'carthage' || army.owner === 'rome_rival') {
        continue; // the war is over — no notice needed per enemy army
      }
      // owner === 'player'
      const decision = personalArmyDecisions[army.id] ?? 'retain';
      const commander = army.commanderId ? family.find(c => c.id === army.commanderId) : undefined;
      if (decision === 'retain' && commander) {
        const troops = army.units.map(armyUnitToTroop);
        family = family.map(c => (c.id === commander.id ? { ...c, veterans: [...c.veterans, ...troops] } : c));
        notes.push(`${army.name} stands down; its veterans return to ${commander.name}'s service.`);
      } else if (decision === 'retain') {
        notes.push(`${army.name} disperses — with no commander left to retain it.`);
      } else {
        notes.push(`${army.name} is disbanded.`);
      }
    }

    set({
      endlessMode: true,
      runFinished: false,
      pendingEpilogue: null,
      // Phase 5, Chunk P5-D — endlessMode is a top-level boolean, not in
      // `flags`, so it isn't reachable by the `flag` EventCondition. Mirrored
      // here (the one place Endless mode is ever entered) so evt-end-*
      // ambience events can gate on it without a new condition type.
      flags: { ...s.flags, 'endless-mode-active': true },
      // Chunk C9 — every theatre Army is gone once Endless mode begins (the
      // campaign step no-ops from here on, gated on `endlessMode` in
      // turnSequencer.ts's step 6c); controllers are left exactly as they
      // stand ("frozen as-won") since nothing will ever flip them again.
      armies: [],
      family,
      log: [...s.log, ...notes.map(text => mkLog(label, text, 'neutral'))],
    });
  },

  // ─── Resources ───────────────────────────────────────────────────────────────

  spendResource: (resource, amount) => {
    const s = get();
    const current = s[resource] as number;
    if (current < amount) return;
    set({ [resource]: current - amount });
  },

  // ─── Domus ───────────────────────────────────────────────────────────────────

  setBlockChoice: (block, choice) => {
    const s = get();
    if (choice && !findOption(s, block, choice)) return;
    // A summoned block is not the pater's to spend, nor is one already spent on
    // a case; the habit beneath it stays.
    if (summonsFor(s, block)?.forced || caseWorkOn(s, block)) return;
    // He cannot unspend a midday he has already used in the Senate.
    if (middayHeld(s, block) && !(choice && ATTENDANCE_OPTIONS.includes(choice.option))) return;
    const { [block]: _seen, ...planNotices } = s.planNotices;
    set({ seasonPlan: { ...s.seasonPlan, [block]: choice }, planNotices });
  },

  searchStaff: (role, block) => {
    const s = get();
    const patch = searchStaff(s, role, block, () => actionRng(`staff-search:${role}`));
    if (!patch) return;
    set({ ...patch, ...bumpActions(s), ...bumpSpend(s, { denarii: BALANCE.staff.searchCost }) });
  },

  hireStaff: (candidateId, replace = false) => {
    const s = get();
    const result = hireStaff(s, candidateId, replace);
    if (!result) return false;
    const { hired, replaced } = result;
    const role = roleNoun(hired.role);
    const report = replaced
      ? `${hired.name} takes the place of ${replaced.name} as your ${role}.`
      : `${hired.name} joins your household as ${role}.`;
    set({ ...result.patch, log: [...s.log, mkLog(turnLabel(s), report, 'neutral')], ...bumpActions(s) });
    return true;
  },

  turnDownStaff: (role) => set(s => ({ staffSearches: s.staffSearches.filter(x => x.role !== role) })),

  promoteClient: (clientId, role, replace = false) => {
    const s = get();
    const result = promoteClient(s, clientId, role, replace);
    if (!result) return false;
    const { hired, replaced } = result;
    const noun = roleNoun(hired.role);
    const report = replaced
      ? `${hired.name}, once your client, takes the place of ${replaced.name} as your ${noun}.`
      : `${hired.name}, once your client, joins your household as ${noun}.`;
    set({ ...result.patch, log: [...s.log, mkLog(turnLabel(s), report, 'good')], ...bumpActions(s) });
    return true;
  },

  assignStaff: (staffId, characterId) => {
    const s = get();
    const result = assignStaff(s, staffId, characterId);
    if (!result) return null;
    if ('refused' in result) return result.refused;
    set({ staff: result.staff, ...bumpActions(s) });
    return null;
  },

  giftStaff: (staffId) => {
    const s = get();
    const patch = giveGift(s, staffId);
    if (!patch) return;
    set({ ...patch, ...bumpActions(s), ...bumpSpend(s, { denarii: BALANCE.staff.gift.cost }) });
  },

  grantStaffLeave: (staffId) => {
    const s = get();
    const staff = grantLeave(s, staffId);
    if (staff) set({ staff, ...bumpActions(s) });
  },

  dismissStaff: (staffId) => {
    const s = get();
    const leaving = s.staff.find(x => x.id === staffId);
    if (!leaving) return;
    set({
      staff: s.staff.filter(x => x !== leaving),
      log: [...s.log, mkLog(turnLabel(s), `You dismiss ${leaving.name}.`, 'neutral')],
      ...bumpActions(s),
    });
  },

  makeSenateMove: (choice) => {
    const s = get();
    if (summonsFor(s, 'midday')?.defId !== MAMERTINE_SUMMONS_ID) return;
    const result = makeSenateMove(s, choice, deriveRng(s.rngSeed, s.turnNumber, 'debate'));
    if (!result) return;
    const label = `${Math.abs(s.year)} BC · ${SEASON_NAMES[s.seasonIndex]}`;
    set({
      clans: result.state.clans,
      lifetimeDignitas: result.state.lifetimeDignitas,
      senateMove: result.state.senateMove,
      log: [...s.log, mkLog(label, result.report, 'neutral')],
    });
  },

  setSummonsDeclined: (block, declined) => {
    const s = get();
    const called = summonsFor(s, block);
    if (!called?.def.refusal) return;
    // He cannot be absent from a session he has already taken his turn in.
    if (declined && s.senateMove && called.defId === MAMERTINE_SUMMONS_ID) return;
    if (declined && s.senateActed && called.def.senateSitting) return;
    // The time he stayed away for has gone on a case.
    if (!declined && caseWorkOn(s, block)) return;
    set({ summonses: s.summonses.map(x => (x.block === block ? { ...x, declined } : x)) });
  },

  selectCharacter: (id) => set({ selectedCharacterId: id }),

  // P2-C: deterministic, escalating-cost training. Always succeeds; costs
  // BALANCE.training.fidesCostPerTargetLevel × targetLevel Fides; once per
  // season per character (trainedThisSeason, reset in endSeason); capped at
  // BALANCE.training.skillCap.
  trainCharacter: (characterId, skill) => {
    const s = get();
    const { rollTraining } = require('../engine/houseEngine');
    const char = s.family.find((c) => c.id === characterId);
    if (!char) return null;
    // Every bar to training (season, age, cap, Fides, illness, captivity) is
    // the one the character view shows.
    const row = trainingOptions(s, char).find(r => r.skill === skill);
    if (!row || row.disabled) return null;
    const refused = refusalOf(s, char, { kind: 'train', skill });
    if (refused) return refused;
    const currentLevel = char.skills[skill];
    const targetLevel = currentLevel + 1;
    const cost = calcTrainingCost(currentLevel);

    // Training rolls: harder as the skill rises. Fides is spent on the attempt
    // either way — only the +1 is uncertain.
    const result = rollTraining(currentLevel, actionRng(`training:${characterId}:${skill}`)());

    const label = turnLabel(s);
    set({
      fides: s.fides - cost,
      family: actedFor(result.success
        ? s.family.map((c) =>
            c.id === characterId
              ? { ...c, skills: { ...c.skills, [skill]: targetLevel } }
              : c
          )
        : s.family, characterId, 'training', s.turnNumber),
      trainedThisSeason: [...s.trainedThisSeason, characterId],
      log: [...s.log, mkLog(
        label,
        result.success
          ? `${char.name} trains ${skill} to ${targetLevel} (−${cost} Fides).`
          : `${char.name}'s training in ${skill} makes no headway this season (−${cost} Fides spent regardless).`,
        result.success ? 'good' : 'bad'
      )],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: cost }),
    });
    return null;
  },

  commissionLaudatio: () => {
    const s = get();
    if (s.fides < 10) return;
    const label = turnLabel(s);
    set({
      fides: s.fides - 10,
      lifetimeDignitas: s.lifetimeDignitas + 10,
      log: [...s.log, mkLog(label, 'A laudatio commissioned. Lifetime Dignitas +10.', 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: 10 }),
    });
  },

  performAdrogatio: () => {
    const s = get();
    if (s.denarii < 50) return;
    const label = turnLabel(s);
    set({
      denarii: s.denarii - 50,
      log: [...s.log, mkLog(label, `Adrogatio performed. A citizen adopted into the ${s.gensPlural}.`, 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: 50 }),
    });
  },

  // ─── Curia ───────────────────────────────────────────────────────────────────

  expandBill: (billId, type) => set({ _expandedBill: billId, _expandedType: type }),
  collapseBill: () => set({ _expandedBill: null, _expandedType: null }),

  voteBill: (billId, vote) => {
    const s = get();
    const bill = s.bills.find((b) => b.id === billId);
    if (!bill || senateClosed(s)) return;
    const voteFidesCost = bill.voteGravitasCost ?? BALANCE.senate.voteFidesCostDefault;
    if (s.fides < voteFidesCost) return;
    const delta = vote === 'vote_for'
      ? (bill.voteForSupport ?? 15)
      : (bill.voteAgainstSupport ?? -15);
    const label = turnLabel(s);
    set({
      fides: s.fides - voteFidesCost,
      // QA Audit Fix Plan, Chunk C — Bill.playerVote (models/bill.ts) is a
      // real field CuriaScreen.tsx already reads to show a vote badge, but
      // nothing ever wrote it. Set here to the same literal the model
      // expects — this action's own `vote` param is already typed
      // 'vote_for' | 'vote_against', matching two of playerVote's three
      // union members exactly.
      bills: s.bills.map((b) =>
        b.id === billId ? { ...b, support: b.support + delta, playerVote: vote } : b
      ),
      senateActed: true,
      _expandedBill: null,
      _expandedType: null,
      log: [...s.log, mkLog(label, `Voted ${vote === 'vote_for' ? 'for' : 'against'} ${bill.name}.`, 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: voteFidesCost }),
    });
  },

  speechBill: (billId, direction) => {
    const s = get();
    const bill = s.bills.find((b) => b.id === billId);
    if (!bill || senateClosed(s)) return;
    const speechFidesCost = bill.speechGravitasCost ?? BALANCE.senate.speechFidesCostDefault;
    if (s.fides < speechFidesCost) return;
    const player = s.family.find((c) => c.isPlayer);
    const rhetoric = effectiveSkill(player, 'rhetoric');
    const roll = actionRng(`speech:${bill.name}`)();
    const success = roll < 0.4 + rhetoric * 0.06;
    const baseDelta = direction === 'for'
      ? (bill.speechForSupport ?? 20)
      : (bill.speechAgainstSupport ?? -20);
    // Rhetoric scales the swing itself, not just whether it lands: 0.5x at rhetoric 0,
    // 1x (the old flat default) at rhetoric 5, 1.5x at rhetoric 10.
    const rhetoricMultiplier = 0.5 + rhetoric * 0.1;
    const delta = success ? Math.round(baseDelta * rhetoricMultiplier) : 0;
    const label = turnLabel(s);
    set({
      fides: s.fides - speechFidesCost,
      bills: s.bills.map((b) =>
        b.id === billId ? { ...b, support: b.support + delta } : b
      ),
      senateActed: true,
      _expandedBill: null,
      _expandedType: null,
      log: [
        ...s.log,
        mkLog(
          label,
          success
            ? `Speech ${direction === 'for' ? 'for' : 'against'} ${bill.name} sways the Senate.`
            : `Speech on ${bill.name} fails to move the chamber.`,
          success ? 'good' : 'neutral'
        ),
      ],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: speechFidesCost }),
    });
  },

  filibusterBill: (billId) => {
    const s = get();
    const bill = s.bills.find((b) => b.id === billId);
    if (!bill || senateClosed(s)) return;
    if (s.fides < BALANCE.senate.filibusterFidesCost) return;
    const label = turnLabel(s);
    set({
      fides: s.fides - BALANCE.senate.filibusterFidesCost,
      // QA Audit Fix Plan, Chunk C — see voteBill's identical comment on
      // Bill.playerVote.
      // A question before an assembly has its count put off instead.
      bills: s.bills.map((b) => {
        if (b.id !== billId) return b;
        return assemblyOf(b)
          // playerVote is left alone: it says which side the house backs.
          ? { ...b, heldSeasons: (b.heldSeasons ?? 0) + 1 }
          : { ...b, turnsLeft: b.turnsLeft + 1, playerVote: 'filibuster' };
      }),
      senateActed: true,
      _expandedBill: null,
      _expandedType: null,
      log: [...s.log, mkLog(label, `Filibuster delays ${bill.name} by one season.`, 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: BALANCE.senate.filibusterFidesCost }),
    });
  },

  submitBill: (template, options) => {
    const s = get();
    if (s.fides < BALANCE.senate.submitBillFidesCost) return;
    if (failedThisYear(s, template.name)) return;
    // Only a Tribune takes a proposal to the plebs, and only a law.
    const toPlebs = !!options?.toPlebs && playerIsTribune(s) && (template.vote ?? 'law') === 'law';
    const newBill: Bill = {
      ...template, id: `player-bill-${Date.now()}`, playerSubmitted: true,
      ...(toPlebs ? { vote: 'plebiscite' as const } : {}),
    };
    const label = turnLabel(s);
    set({
      fides: s.fides - BALANCE.senate.submitBillFidesCost,
      bills: [...s.bills, newBill],
      log: [...s.log, mkLog(label, `${newBill.name} tabled in the Senate.`, 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: BALANCE.senate.submitBillFidesCost }),
    });
  },

  // ─── Munificence (P2-F) ─────────────────────────────────────────────────────
  // Wealth-to-standing conversion: feasts, games, temple restorations, endowments.
  // Requirement/cost/effect math lives in munificenceEngine.ts (Aedile discount,
  // shared 'games' slot, cooldowns); this action assembles the state patch.

  performMunificence: (actId) => {
    const s = get();
    const act = getMunificenceAct(actId);
    if (!act) return;

    const check = checkMunificenceRequirements(s, act);
    if (!check.ok) {
      console.warn(`[performMunificence] Blocked (${actId}): ${check.reason}`);
      return;
    }

    const cost = getMunificenceCost(s, act);
    const effects = getMunificenceEffects(s, act);
    const label = turnLabel(s);

    // Crisis track deltas (unrest relief, constitution boost from temples)
    let crisis = s.crisis;
    if (effects.crisisDeltas) {
      for (const [trackId, delta] of Object.entries(effects.crisisDeltas) as [CrisisTrackId, number][]) {
        crisis = { ...crisis, [trackId]: applyTrackDelta(crisis[trackId], delta) };
      }
    }

    // Rome stats
    const rome = {
      ...s.rome,
      plebs:     Math.min(100, s.rome.plebs + (effects.plebs ?? 0)),
      stability: Math.min(100, s.rome.stability + (effects.stability ?? 0)),
    };

    // Usage record — lastUsedTurn drives cooldowns, usesThisYear the shared 'games'
    // slot and onceThisYear acts, totalUses the per-game caps (temples, endowments).
    const prevUsage = s.munificenceUsage[actId] ?? {};
    const munificenceUsage = {
      ...s.munificenceUsage,
      [actId]: {
        lastUsedTurn: s.turnNumber,
        usesThisYear: (prevUsage.usesThisYear ?? 0) + 1,
        totalUses:    (prevUsage.totalUses ?? 0) + 1,
      },
    };

    const endowments = effects.grantsEndowment ? [...s.endowments, actId] : s.endowments;

    // Grand Games vote bonus: a standing bonus (electionEngine), not one-shot —
    // recasting always refreshes to full and resets the decay clock (P2-F design decision).
    let grandGamesVoteBonus = s.grandGamesVoteBonus;
    let grandGamesBonusYearsUntilDecay = s.grandGamesBonusYearsUntilDecay;
    if (effects.electionVoteBonus !== undefined) {
      grandGamesVoteBonus = effects.electionVoteBonus;
      grandGamesBonusYearsUntilDecay = BALANCE.munificence.grandGames.electionVoteBonusDecayIntervalYears;
    }

    // Games acts reset the "no games" unrest-escalation counter (crisisEngine
    // calcUnrestEscalation reads seasonsSinceAedileGames — previously nothing ever
    // reset it; Fund the Ludi / Grand Games are now the one games system that does).
    const flags = act.requirements.slot === 'games'
      ? { ...s.flags, seasonsSinceAedileGames: 0 }
      : s.flags;

    const effectParts: string[] = [];
    if (effects.plebs)            effectParts.push(`Plebs +${effects.plebs}`);
    if (effects.fides)            effectParts.push(`Fides +${effects.fides}`);
    if (effects.lifetimeDignitas) effectParts.push(`Lifetime Dignitas +${effects.lifetimeDignitas}`);
    if (effects.stability)        effectParts.push(`Stability +${effects.stability}`);
    if (effects.grantsEndowment)  effectParts.push('permanent Fides income');
    if (effects.electionVoteBonus !== undefined) effectParts.push(`+${effects.electionVoteBonus} votes at the next election`);
    const logMsg = `${act.name} performed.${effectParts.length ? ' ' + effectParts.join(', ') + '.' : ''}`;

    // Grand acts trigger a Philon interstitial — shown immediately (not deferred
    // to season end), reusing the P2-B/P2-D injectNoticeEvent pattern.
    let pendingEvents = s.pendingEvents;
    let activeEvent = s.activeEvent;
    if (act.isGrandAct) {
      const player = s.family.find(c => c.isPlayer);
      const bodyText = act.id === 'grand-games'
        ? 'Philon, aglow: "Rome roared your name today, Domine. Ten thousand strangers now consider themselves your personal friends. Some of them vote."'
        : 'Philon, quietly proud: "A gift to the city that outlives us both, Domine. Rome does not easily forget who paid for its bread, or its water."';
      const notice = injectNoticeEvent(
        'evt-munificence-grand-act', s.turnNumber, player?.id ?? 'pc-1', { title: act.name, bodyText },
      );
      if (activeEvent) {
        pendingEvents = [...pendingEvents, notice];
      } else {
        activeEvent = notice;
      }
    }

    set({
      denarii: s.denarii - cost.denarii,
      fides:   s.fides - cost.fides + (effects.fides ?? 0),
      rome,
      crisis,
      lifetimeDignitas: s.lifetimeDignitas + (effects.lifetimeDignitas ?? 0),
      munificenceUsage,
      endowments,
      grandGamesVoteBonus,
      grandGamesBonusYearsUntilDecay,
      flags,
      pendingEvents,
      activeEvent,
      log: [...s.log, mkLog(label, logMsg, 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: cost.fides, denarii: cost.denarii }),
    });
  },

  // ─── Forum ───────────────────────────────────────────────────────────────────

  expandClan: (clanId) => set({ expandedClanId: clanId, selectedLeaderId: null }),
  selectLeader: (leaderId) => set({ selectedLeaderId: leaderId }),

  buyInfluence: (leaderId) => {
    const s = get();
    if (s.fides < BALANCE.diplomacy.buyInfluenceFidesCost) return;
    const found = findClanAndLeader(s.clans, leaderId);
    if (!found) return;
    const label = turnLabel(s);
    const relationshipDelta = BALANCE.diplomacy.buyInfluenceRelationshipGain;
    const clanTotalVotes = found.clan.leaders.reduce((sum, l) => sum + l.votes, 0);
    const repDelta = computeReputationDelta(relationshipDelta, found.leader.votes, clanTotalVotes);
    set({
      fides: s.fides - BALANCE.diplomacy.buyInfluenceFidesCost,
      clans: s.clans.map((clan) => ({
        ...clan,
        leaders: clan.leaders.map((l) =>
          l.id === leaderId ? changeRegard(l, relationshipDelta, 'Your gift', s.turnNumber) : l
        ),
      })),
      log: [...s.log, mkLog(label, 'Influence purchased with a clan leader.', 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: BALANCE.diplomacy.buyInfluenceFidesCost }),
    });
    get().adjustClanReputation(found.clan.id, repDelta, found.clan.name);
  },

  forgeAlliance: (leaderId) => {
    const s = get();
    if (s.fides < BALANCE.diplomacy.forgeAllianceFidesCost) return;
    const found = findClanAndLeader(s.clans, leaderId);
    if (!found) return;
    const label = turnLabel(s);
    const relationshipDelta = BALANCE.diplomacy.forgeAllianceRelationshipGain;
    const clanTotalVotes = found.clan.leaders.reduce((sum, l) => sum + l.votes, 0);
    const repDelta = computeReputationDelta(relationshipDelta, found.leader.votes, clanTotalVotes);
    set({
      fides: s.fides - BALANCE.diplomacy.forgeAllianceFidesCost,
      clans: s.clans.map((clan) => ({
        ...clan,
        leaders: clan.leaders.map((l) =>
          l.id === leaderId ? { ...changeRegard(l, relationshipDelta, 'Your alliance', s.turnNumber), alliance: true } : l
        ),
      })),
      log: [...s.log, mkLog(label, 'Alliance forged with a clan leader.', 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: BALANCE.diplomacy.forgeAllianceFidesCost }),
    });
    get().adjustClanReputation(found.clan.id, repDelta, found.clan.name);
  },

  arrangeMarriageForum: (leaderId, relativeId) => {
    const s = get();
    if (s.fides < BALANCE.diplomacy.arrangeMarriageFidesCost) return null;
    const found = findClanAndLeader(s.clans, leaderId);
    const relative = marriageCandidates(s).find(c => c.id === relativeId);
    if (!found || !relative) return null;
    const partner = proposedPartner(s, found.clan, leaderId, relative);
    const refused = refusalFrom(s, relativeId, { kind: 'marriage', partnerTraits: partner.traits });
    if (refused) return refused;
    const action: OmenAction = { kind: 'marriage', leaderId, relativeId };
    if (omenHeeded(s, omenKey(action))) return 'An ill omen has put this match off until next season.';
    if (omenInterrupts(action)) return null;
    beginMarriage(leaderId, relativeId);
    return null;
  },

  // Phase 4, Chunk P4-A — rewired onto secretEngine.attemptGather. Cost is
  // for the attempt, win or lose (matches the old action's unconditional
  // deduction). Success yields a visible Secret and resets that leader's
  // groundwork; failure raises groundwork toward a future attempt.
  gatherIntelligence: (leaderId, agentId) => {
    const s = get();
    if (s.fides < BALANCE.secrets.gatherCostFides) return null;
    const refused = refusalFrom(s, agentId, { kind: 'intrigue' });
    if (refused) return refused;
    const label = turnLabel(s);
    const gatherRng = actionRng(`gather:${leaderId}`);
    const result = attemptGather(s, leaderId, agentId, gatherRng(), gatherRng);

    set({
      fides: s.fides - BALANCE.secrets.gatherCostFides,
      family: actedFor(s.family, agentId, 'intrigue', s.turnNumber),
      clans: s.clans.map((clan) => ({
        ...clan,
        leaders: clan.leaders.map((l) =>
          l.id === leaderId ? { ...l, intelGroundwork: result.groundwork } : l
        ),
      })),
      secrets: result.secret ? [...s.secrets, result.secret] : s.secrets,
      log: [...s.log, mkLog(
        label,
        result.success
          ? `Intelligence gathered: ${result.secret!.flavorText}`
          : 'The attempt turns up nothing of use this season.',
        result.success ? 'good' : 'neutral'
      )],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: BALANCE.secrets.gatherCostFides }),
    });
    return null;
  },

  // ─── Phase 4, Chunk P4-B — Secret verbs ────────────────────────────────────
  // Player-held Secrets on a leader (subject.kind==='leader', holder==='player').
  // Deterrence (isDeterred) blocks every verb here — "and vice versa" in the
  // plan's mutual-standoff invariant means the player's own held Secret is
  // just as frozen as the leader's, while a Cold War holds.

  leverageSecretForBill: (secretId, billId, direction) => {
    const s = get();
    const secret = s.secrets.find(sec => sec.id === secretId);
    if (!secret || secret.holder !== 'player' || secret.subject.kind !== 'leader' || secret.status !== 'held') return;
    if (isDeterred(secret.subject.leaderId, s.secrets)) return;
    const found = findClanAndLeader(s.clans, secret.subject.leaderId);
    const bill = s.bills.find(b => b.id === billId);
    if (!found || !bill) return;

    const delta = computeLeverageBillSupportDelta(found.leader.votes, direction);
    const label = turnLabel(s);
    set({
      bills: s.bills.map(b => b.id === billId ? { ...b, support: Math.min(100, Math.max(-100, b.support + delta)) } : b),
      secrets: s.secrets.map(sec => sec.id === secretId ? { ...sec, status: 'spent' as const } : sec),
      log: [...s.log, mkLog(label, `You leverage what you hold on ${found.leader.name} — their bloc's weight swings behind ${bill.name}.`, 'good')],
      ...bumpActions(s),
    });
  },

  leverageSecretForElection: (secretId) => {
    const s = get();
    const secret = s.secrets.find(sec => sec.id === secretId);
    if (!secret || secret.holder !== 'player' || secret.subject.kind !== 'leader' || secret.status !== 'held') return;
    if (!s.campaigning) return;
    if (isDeterred(secret.subject.leaderId, s.secrets)) return;
    const found = findClanAndLeader(s.clans, secret.subject.leaderId);
    if (!found) return;

    const label = turnLabel(s);
    set({
      campaignVotes: { ...s.campaignVotes, [secret.subject.leaderId]: 'for' as const },
      secrets: s.secrets.map(sec => sec.id === secretId ? { ...sec, status: 'spent' as const } : sec),
      log: [...s.log, mkLog(label, `${found.leader.name} pledges support to your campaign — the price of your silence.`, 'good')],
      ...bumpActions(s),
    });
  },

  extortSecret: (secretId) => {
    const s = get();
    const secret = s.secrets.find(sec => sec.id === secretId);
    if (!secret || secret.holder !== 'player' || secret.subject.kind !== 'leader' || secret.status !== 'held') return;
    if (isDeterred(secret.subject.leaderId, s.secrets)) return;
    const found = findClanAndLeader(s.clans, secret.subject.leaderId);
    if (!found) return;

    const label = turnLabel(s);
    set({
      secrets: s.secrets.map(sec => sec.id === secretId ? { ...sec, status: 'extorting' as const } : sec),
      log: [...s.log, mkLog(label, `You begin quietly bleeding ${found.leader.name} for coin.`, 'neutral')],
      ...bumpActions(s),
    });
  },

  // "Stoppable any season" — but reverting to 'held' would be free money
  // already banked (the plan's own note); stopping spends the Secret.
  stopExtortion: (secretId) => {
    const s = get();
    const secret = s.secrets.find(sec => sec.id === secretId);
    if (!secret || secret.holder !== 'player' || secret.status !== 'extorting') return;

    const label = turnLabel(s);
    set({
      secrets: s.secrets.map(sec => sec.id === secretId ? { ...sec, status: 'spent' as const } : sec),
      log: [...s.log, mkLog(label, 'You cut the leash — the extortion ends.', 'neutral')],
      ...bumpActions(s),
    });
  },

  burnSecret: (secretId) => {
    const s = get();
    const secret = s.secrets.find(sec => sec.id === secretId);
    if (!secret || secret.holder !== 'player' || secret.subject.kind !== 'leader' || secret.status !== 'held') return;
    if (isDeterred(secret.subject.leaderId, s.secrets)) return;
    const found = findClanAndLeader(s.clans, secret.subject.leaderId);
    if (!found) return;
    const { clan, leader } = found;

    const voteLoss = computeBurnVoteLoss(leader.votes);
    const currentRep = s.familyReputations[clan.id] ?? 0;
    const label = turnLabel(s);
    set({
      clans: s.clans.map(c => c.id === clan.id ? {
        ...c,
        leaders: c.leaders.map(l => l.id === leader.id ? { ...l, votes: Math.max(0, l.votes - voteLoss) } : l),
      } : c),
      familyReputations: { ...s.familyReputations, [clan.id]: Math.min(currentRep, BALANCE.secrets.burnClanRepFloor) },
      secrets: s.secrets.map(sec => sec.id === secretId ? { ...sec, status: 'spent' as const } : sec),
      log: [...s.log, mkLog(label, `Scandal breaks: ${secret.flavorText} ${leader.name} loses ${voteLoss} votes as the story spreads — ${clan.name} turns hostile.`, 'good')],
      flags: {
        ...s.flags,
        // Phase 5, Chunk P5-D — feeds evt-aft-burn-* aftermath events;
        // cleared by that event's terminal choices (flag hygiene).
        'secret-burned-recently': true,
        // Phase 5, Chunk P5-F — the flamma Laurel's detection source. Never
        // cleared (unlike the flag above), since a transient flag racing an
        // aftermath event's resolution can't reliably signal "ever burned".
        'secret-burned-ever': true,
      },
      ...bumpActions(s),
    });
  },

  // ─── Counterplay — on a Secret held against the family ─────────────────────
  // Undiscovered Secrets aren't shown/actionable in the Dossier at all, but
  // guard here too (defense-in-depth against a stale secretId).

  payOffSecret: (secretId) => {
    const s = get();
    const secret = s.secrets.find(sec => sec.id === secretId);
    // 'extorting' is included alongside 'held' — a Secret held against the
    // family that the player is already complying with (resolveSecretDemand's
    // 'extort' comply branch) must still be counterable, the same way the
    // player's own extortion of a leader has a symmetric "Stop Extorting"
    // verb. Without this, once a demand is complied with there was no way
    // to ever end the drain — Pay Off/Discredit silently no-op'd forever.
    if (!secret || secret.holder === 'player' || secret.subject.kind !== 'family'
      || (secret.status !== 'held' && secret.status !== 'extorting') || !secret.discovered) return;
    const cost = payOffCost(secret.potency);
    if (s.denarii < cost) return;

    const label = turnLabel(s);
    set({
      denarii: s.denarii - cost,
      secrets: s.secrets.map(sec => sec.id === secretId ? { ...sec, status: 'neutralized' as const } : sec),
      log: [...s.log, mkLog(label, `${MONEY.title} change hands quietly. The matter is buried — for good.`, 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: cost }),
    });
  },

  discreditSecret: (secretId, agentId) => {
    const s = get();
    const secret = s.secrets.find(sec => sec.id === secretId);
    // See payOffSecret's comment — 'extorting' must remain counterable too.
    if (!secret || secret.holder === 'player' || secret.subject.kind !== 'family'
      || (secret.status !== 'held' && secret.status !== 'extorting') || !secret.discovered) return null;
    if (s.fides < BALANCE.secrets.discreditCostFides) return null;
    const agent = s.family.find(c => c.id === agentId);
    if (!agent) return null;

    const refused = refusalFrom(s, agentId, { kind: 'intrigue' });
    if (refused) return refused;
    const result = attemptDiscredit(secret, effectiveSkill(agent, 'intrigus'), actionRng(`discredit:${secretId}`)());
    const label = turnLabel(s);
    set({
      fides: s.fides - BALANCE.secrets.discreditCostFides,
      family: actedFor(s.family, agentId, 'intrigue', s.turnNumber),
      secrets: s.secrets.map(sec => sec.id === secretId
        ? (result.success ? { ...sec, status: 'neutralized' as const } : { ...sec, potency: result.newPotency })
        : sec),
      log: [...s.log, mkLog(
        label,
        result.success
          ? `${agent.name} quietly discredits the story. It dissolves into rumor.`
          : `${agent.name}'s cover-up unravels — if anything, the story grows sharper.`,
        result.success ? 'good' : 'bad'
      )],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: BALANCE.secrets.discreditCostFides }),
    });
    return null;
  },

  // ─── Cursus ──────────────────────────────────────────────────────────────────

  declareCampaign: (officeId) => {
    const s = get();
    const pater = s.family.find(c => c.isPlayer);
    if (!pater || pater.officeId || s.tribuneCandidateId === pater.id || officeId === 'dictator') return;
    if (omenInterrupts({ kind: 'candidacy', characterId: pater.id, officeId })) return;
    beginCandidacy(pater.id, officeId);
  },

  useOfficeAction: (actionId) => {
    const s = get();
    const { OFFICES, TRIBUNE_OFFICE } = require('../data/offices');
    const { getUnlockedAssetActions } = require('../engine/assetEngine');

    // Flatten all inOfficeActions from every office + Tribune (legacy effect path).
    // OFFICE_ACTIONS no longer exported separately from offices.ts — search inline.
    const allActions: any[] = [
      ...OFFICES.flatMap((o: any) => o.inOfficeActions ?? []),
      ...(TRIBUNE_OFFICE?.inOfficeActions ?? []),
    ];
    const action = allActions.find((a: any) => a.id === actionId);
    if (!action) return;

    if (action.requiresAssetAction) {
      const unlocked = getUnlockedAssetActions(s.ownedAssets);
      if (!unlocked.includes(action.requiresAssetAction)) return;
    }

    const resourceKey = action.resource as keyof typeof s | undefined;
    if (resourceKey && (s[resourceKey] as number) < action.costVal) return;

    const patch = action.effect(s, lazyActionRng(`office:${action.id}`));
    const { logMsg, ...statePatch } = patch;
    const label = turnLabel(s);

    set({
      ...statePatch,
      ...(resourceKey ? { [resourceKey]: (s[resourceKey] as number) - action.costVal } : {}),
      log: [...s.log, mkLog(label, logMsg, 'neutral')],
      lastOfficeActionResult: { actionName: action.name, text: logMsg ?? action.desc ?? 'Done.' },
      ...bumpActions(s),
      ...bumpSpend(s, {
        fides:   resourceKey === 'fides'   ? action.costVal : undefined,
        denarii: resourceKey === 'denarii' ? action.costVal : undefined,
      }),
    });
  },

  // ─── Reputation ─────────────────────────────────────────────────────────────

  adjustClanReputation: (clanId, delta, clanName) => {
    const s = get();
    const current = s.familyReputations[clanId] ?? 0;
    const { newScore, crossedThreshold } = adjustReputation(current, delta);
    const newReps = { ...s.familyReputations, [clanId]: newScore };
    set({
      familyReputations: newReps,
      ...(crossedThreshold ? {
        seasonOverlayEvents: [...s.seasonOverlayEvents,
          `${clanName} now regards the ${s.gensPlural} as "${crossedThreshold.label}".`]
      } : {}),
    });
  },

  // ─── Ambitions ──────────────────────────────────────────────────────────────

  selectAmbition: (definitionId, scope, assignedCharacterId) => {
    const s = get();
    const { getAmbitionDefinition } = require('../engine/ambitionEngine');
    const def = getAmbitionDefinition(definitionId);
    if (!def) return;
    const newAmbition = {
      definitionId,
      scope,
      assignedCharacterId,
      status: 'active' as const,
      turnActivated: s.turnNumber,
      turnsRemaining: def.expiresInTurns,
    };
    // Picking a new ambition for a scope (initial selection or a deliberate change from
    // the Domus tab) always supersedes whatever's currently active there — dropped for
    // free, with no reward or expiry consequence, since it's a choice, not a timeout.
    const survivingAmbitions = s.ambitions.filter(a =>
      !(a.status === 'active' && a.scope === scope &&
        (scope !== 'character' || a.assignedCharacterId === assignedCharacterId))
    );
    set({
      ambitions: [...survivingAmbitions, newAmbition],
      pendingAmbitionScopes: s.pendingAmbitionScopes.filter(sc => sc !== scope),
    });
  },

  dismissAmbitionSelection: () => set({ pendingAmbitionScopes: [] }),

  clearAmbitionScope: (scope) => set((s) => ({
    pendingAmbitionScopes: s.pendingAmbitionScopes.filter(sc => sc !== scope),
  })),

  // Opens the ambition picker for a scope on demand (e.g. tapping an ambition in the
  // Domus character modal to change it), independent of the season-end auto-prompt.
  requestAmbitionChange: (scope) => set((s) => ({
    pendingAmbitionScopes: s.pendingAmbitionScopes.includes(scope)
      ? s.pendingAmbitionScopes
      : [...s.pendingAmbitionScopes, scope],
  })),

  // ─── Clientela ──────────────────────────────────────────────────────────────

  addClient: (type, name, flavourTitle, flavourText) => {
    const s = get();
    const { buildClient } = require('../engine/clientEngine');
    // Player-initiated acquisition only; event-driven client grants (_addClient patches,
    // resolveEvent) are exempt, same as every other narrative-effect-always-
    // lands convention in this codebase.
    if (s.clients.length >= getClientLimit(s.house)) return;
    const newClient = buildClient(
      `client-${Date.now()}`,
      name,
      type,
      flavourTitle,
      flavourText,
      s.turnNumber,
      actionRng(`client:${name}`),
    );
    set({ clients: [...s.clients, newClient] });
  },

  removeClient: (clientId) => set((s) => ({
    clients: s.clients.filter(c => c.id !== clientId),
  })),

  // ─── Assets ─────────────────────────────────────────────────────────────────

  // July 2026 fixes, Chunk E — locationId 'latium' writes to the flat
  // GameState.ownedAssets; any other locationId is a CityState.id and writes
  // to that city's nested ownedAssets (and applies its one-time
  // localSupportGain, a province-only concept). Unifies what used to be
  // this action plus a separate purchaseCityAsset, now that both locations
  // share the same AssetDefinition/OwnedAsset shape.
  purchaseAsset: (locationId, definitionId) => {
    const s = get();
    const { purchaseCost, getDefinition } = require('../engine/assetEngine');

    const isLatium = locationId === 'latium';
    const city = isLatium ? null : s.cities.find(p => p.id === locationId);
    if (!isLatium && !city) return;

    const ownedAssets = isLatium ? s.ownedAssets : city!.ownedAssets;
    if (ownedAssets.some(a => a.definitionId === definitionId)) return;

    const def = getDefinition(definitionId);
    if (!def) return;

    const cost = purchaseCost(definitionId);
    if (s.denarii < cost) return;

    const newAsset: OwnedAsset = {
      definitionId,
      currentTier: 1,
      turnAcquired: s.turnNumber,
    };

    const label = turnLabel(s);
    const logMsg = isLatium
      ? `${def.name} acquired. (${def.tiers[0].label})`
      : `${def.name} acquired in ${locationId}. (${def.tiers[0].label})`;

    set({
      denarii: s.denarii - cost,
      ...(isLatium
        ? { ownedAssets: [...s.ownedAssets, newAsset] }
        : {
            cities: s.cities.map(p =>
              p.id === locationId
                ? {
                    ...p,
                    ownedAssets: [...p.ownedAssets, newAsset],
                    localSupport: Math.min(100, p.localSupport + (def.localSupportGain ?? 0)),
                  }
                : p
            ),
          }),
      log: [...s.log, mkLog(label, logMsg, 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: cost }),
    });
  },

  upgradeAsset: (locationId, definitionId) => {
    const s = get();
    const { upgradeCost, getDefinition } = require('../engine/assetEngine');

    const isLatium = locationId === 'latium';
    const city = isLatium ? null : s.cities.find(p => p.id === locationId);
    if (!isLatium && !city) return;

    const ownedAssets = isLatium ? s.ownedAssets : city!.ownedAssets;
    const owned = ownedAssets.find(a => a.definitionId === definitionId);
    if (!owned) return;
    if (owned.currentTier === 3) return;

    const def = getDefinition(definitionId);
    if (!def) return;

    const cost = upgradeCost(owned);
    if (cost === null || s.denarii < cost) return;

    const newTier = (owned.currentTier + 1) as 2 | 3;
    const tierLabel = def.tiers[newTier - 1].label;
    const label = turnLabel(s);
    const logMsg = isLatium
      ? `${def.name} upgraded to ${tierLabel}.`
      : `${def.name} upgraded to ${tierLabel} in ${locationId}.`;

    set({
      denarii: s.denarii - cost,
      ...(isLatium
        ? {
            ownedAssets: s.ownedAssets.map(a =>
              a.definitionId === definitionId ? { ...a, currentTier: newTier } : a
            ),
          }
        : {
            cities: s.cities.map(p =>
              p.id === locationId
                ? {
                    ...p,
                    ownedAssets: p.ownedAssets.map(a =>
                      a.definitionId === definitionId ? { ...a, currentTier: newTier } : a
                    ),
                  }
                : p
            ),
          }),
      log: [...s.log, mkLog(label, logMsg, 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: cost }),
    });
  },

  // ─── Family House ───────────────────────────────────────────────────────────

  rentShop: (slotIndex, businessType) => {
    const s = get();
    const { getHouseBusinessDefinition } = require('../data/houseBusinesses');

    if (slotIndex < 0 || slotIndex >= s.house.shops.length) return;
    if (s.house.shops[slotIndex] !== null) return;
    const business = getHouseBusinessDefinition(businessType);
    if (!business) return;
    if (s.denarii < business.cost) return;

    const label = turnLabel(s);
    const shops = [...s.house.shops];
    shops[slotIndex] = businessType;
    set({
      denarii: s.denarii - business.cost,
      house: { ...s.house, shops, improvedShops: s.house.improvedShops.filter(i => i !== slotIndex) },
      log: [...s.log, mkLog(label, `${business.name} opens its doors. (${business.flavorText})`, 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: business.cost }),
    });
  },

  improveShop: (slotIndex) => {
    const s = get();
    const { cost } = BALANCE.house.tabernaImprovement;
    if (!s.house.shops[slotIndex] || s.house.improvedShops.includes(slotIndex) || s.denarii < cost) return;

    set({
      denarii: s.denarii - cost,
      house: { ...s.house, improvedShops: [...s.house.improvedShops, slotIndex] },
      log: [...s.log, mkLog(turnLabel(s), 'The taberna is fitted out to draw better custom.', 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: cost }),
    });
  },

  buyFurnishing: (furnishingId) => {
    const s = get();
    const furnishing = getFurnishingDefinition(furnishingId);
    if (!furnishing) return;
    if (s.house.furnishings.includes(furnishingId)) return;
    if (s.denarii < furnishing.cost) return;
    if (lacksMask(furnishing, s.honouredDead)) return;

    set({
      denarii: s.denarii - furnishing.cost,
      house: {
        ...s.house,
        furnishings: [...s.house.furnishings, furnishingId],
        // Jars are bought full.
        grain: s.house.grain + (furnishing.effect.grainStore ?? 0),
      },
      log: [...s.log, mkLog(turnLabel(s), `${furnishing.name}: the house is fitted out.`, 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: furnishing.cost }),
    });
  },

  putAwayFurnishing: (furnishingId) => {
    const s = get();
    const house = putAway(s.house, furnishingId);
    if (house === s.house) return;
    const { name } = getFurnishingDefinition(furnishingId)!;
    set({ house, log: [...s.log, mkLog(turnLabel(s), `${name}: put away.`, 'neutral')] });
  },

  bringOutFurnishing: (furnishingId) => {
    const s = get();
    const house = bringOut(s.house, furnishingId);
    if (house === s.house) return;
    const { name } = getFurnishingDefinition(furnishingId)!;
    set({ house, log: [...s.log, mkLog(turnLabel(s), `${name}: brought out again.`, 'neutral')] });
  },

  dismissFurnishing: (furnishingId) => {
    const s = get();
    const house = dismiss(s.house, furnishingId);
    if (house === s.house) return;
    const { name } = getFurnishingDefinition(furnishingId)!;
    set({ house, log: [...s.log, mkLog(turnLabel(s), `${name}: dismissed.`, 'neutral')] });
  },

  giveGrain: (clientId) => {
    const s = get();
    const client = s.clients.find(c => c.id === clientId);
    if (!client || s.house.grain <= 0 || !canGiveGrain(client, s.turnNumber)) return;
    const { handoutFides } = BALANCE.house.grain;

    set({
      clients: s.clients.map(c => (c.id === clientId
        ? { ...c, attention: BALANCE.clients.attention.max, giftedOnTurn: s.turnNumber }
        : c)),
      house: { ...s.house, grain: s.house.grain - 1 },
      fides: s.fides + handoutFides,
      log: [...s.log, mkLog(turnLabel(s), `${client.name} is given grain from your stores: +${handoutFides} Fides.`, 'good')],
      ...bumpActions(s),
    });
  },

  mendRoof: () => {
    const s = get();
    const cost = BALANCE.house.roofRepairCost;
    if (!s.house.roofLeaking || s.denarii < cost) return;

    set({
      denarii: s.denarii - cost,
      house: { ...s.house, roofLeaking: false },
      log: [...s.log, mkLog(turnLabel(s), 'The roof over the rain basin is mended.', 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: cost }),
    });
  },

  vacateShop: (slotIndex) => {
    const s = get();
    if (slotIndex < 0 || slotIndex >= s.house.shops.length) return;
    if (s.house.shops[slotIndex] === null) return;

    const label = turnLabel(s);
    const shops = [...s.house.shops];
    shops[slotIndex] = null;
    set({
      house: { ...s.house, shops, improvedShops: s.house.improvedShops.filter(i => i !== slotIndex) },
      log: [...s.log, mkLog(label, 'The shopfront is vacated.', 'neutral')],
      ...bumpActions(s),
    });
  },

  // ─── Trials (Phase 4, Chunk P4-C — "one pipeline, two seats") ──────────────

  fileProsecution: (targetLeaderId, startDelay, speakerId) => {
    const s = get();
    if (s.fides < BALANCE.trials.fileCostFides) return;
    if (s.trials.some(t => t.status !== 'resolved')) return; // one active trial system-wide
    const found = findClanAndLeader(s.clans, targetLeaderId);
    if (!found) return;
    const { leader } = found;

    const gate = canFileProsecution(leader, s.secrets);
    if (!gate.eligible) return;

    const clampedDelay = Math.max(
      BALANCE.trials.startDelayBand[0],
      Math.min(BALANCE.trials.startDelayBand[1], Math.round(startDelay))
    );
    const player = s.family.find(c => c.isPlayer);
    const finalSpeakerId = speakerId ?? player?.id ?? '';

    let charge: ChargeId;
    let chargeSource: ChargeSource;
    let initialNpcStrength: number;
    let consumedSecretIds: string[] = [];
    let secretsPatch = s.secrets;

    if (gate.via === 'secret' && gate.evidenceSecret) {
      charge = mapSecretTypeToTrialCharge(gate.evidenceSecret.type);
      chargeSource = 'secret';
      initialNpcStrength = BALANCE.trials.secretEvidenceBase * gate.evidenceSecret.potency;
      consumedSecretIds = [gate.evidenceSecret.id];
      secretsPatch = s.secrets.map(sec =>
        sec.id === gate.evidenceSecret!.id ? { ...sec, status: 'spent' as const } : sec
      );
    } else {
      // Corruption path — no Secret to infer a specific charge from;
      // 'peculatus' (financial malfeasance) is the most generic
      // corruption-adjacent charge, matching shouldTriggerTrial's own
      // corruption-branch mapping.
      charge = 'peculatus';
      chargeSource = 'corruption';
      initialNpcStrength = BALANCE.trials.corruptionEvidenceBase;
    }

    const newTrial = buildTrialState({
      id: `trial-${Date.now()}`,
      seat: 'prosecution',
      charge,
      chargeSource,
      prosecutor: { kind: 'player', speakerId: finalSpeakerId },
      defendant: { kind: 'leader', leaderId: targetLeaderId },
      filedSeason: s.turnNumber,
      startsSeason: s.turnNumber + clampedDelay,
      initialNpcStrength,
      consumedSecretIds,
      speakerId: finalSpeakerId,
    });

    const label = turnLabel(s);
    set({
      fides: s.fides - BALANCE.trials.fileCostFides,
      trials: [...s.trials, newTrial],
      secrets: secretsPatch,
      log: [...s.log, mkLog(label, `You file charges against ${leader.name}. Trial begins in ${clampedDelay} seasons.`, 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: BALANCE.trials.fileCostFides }),
    });
  },

  /** Free, adjustable until startsSeason (design invariant 8) — locks once
   *  the trial enters session. */
  setTrialApproach: (trialId, approach) => {
    const s = get();
    const trial = s.trials.find(t => t.id === trialId);
    if (!trial || trial.status !== 'preparing' || s.turnNumber >= trial.startsSeason) return;
    set({ trials: s.trials.map(t => t.id === trialId ? { ...t, approach } : t) });
  },

  setTrialSpeaker: (trialId, characterId) => {
    const s = get();
    const trial = s.trials.find(t => t.id === trialId);
    if (!trial || trial.status !== 'preparing' || s.turnNumber >= trial.startsSeason) return;
    if (!s.family.some(c => c.id === characterId)) return;
    set({ trials: s.trials.map(t => t.id === trialId ? { ...t, speakerId: characterId } : t) });
  },

  // ─── The Basilica's prep catalog (Phase 4, Chunk P4-D) ─────────────────────
  // Every verb is a thin wrapper: guard (preparing + not yet in session),
  // affordability/cap check, spend, delegate the PrepRecord delta to the
  // matching pure trialEngine function. Normal wallet checks only — no
  // separate trial action budget (design note under P4-D's prep catalog).

  gatherTrialEvidence: (trialId, agentId) => {
    const s = get();
    const trial = s.trials.find(t => t.id === trialId);
    if (!trial || trial.status !== 'preparing' || s.turnNumber >= trial.startsSeason) return null;
    const usesSoFar = trial.playerPrep.actionsUsed.filter(a => a === 'gather_evidence').length;
    if (usesSoFar >= BALANCE.trials.prep.gatherEvidenceMaxUses) return null;
    const agent = s.family.find(c => c.id === agentId);
    if (!agent) return null;
    const cost = gatherEvidenceCost(usesSoFar);
    if (s.fides < cost) return null;

    const refused = refusalFrom(s, agentId, { kind: 'intrigue' });
    if (refused) return refused;
    const label = turnLabel(s);
    set({
      fides: s.fides - cost,
      family: actedFor(s.family, agentId, 'intrigue', s.turnNumber),
      trials: s.trials.map(t =>
        t.id === trialId ? { ...t, playerPrep: applyGatherEvidence(t.playerPrep, effectiveSkill(agent, 'intrigus')) } : t
      ),
      log: [...s.log, mkLog(label, `${agent.name} gathers evidence for the trial.`, 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: cost }),
    });
    return null;
  },

  presentSecretAsEvidence: (trialId, secretId) => {
    const s = get();
    const trial = s.trials.find(t => t.id === trialId);
    if (!trial || trial.status !== 'preparing' || s.turnNumber >= trial.startsSeason) return;
    const opponentLeaderId = trial.seat === 'defense'
      ? (trial.prosecutor.kind === 'leader' ? trial.prosecutor.leaderId : null)
      : (trial.defendant.kind === 'leader' ? trial.defendant.leaderId : null);
    if (!opponentLeaderId) return;

    const secret = s.secrets.find(sec => sec.id === secretId);
    if (!secret) return;
    if (secret.holder !== 'player' || secret.status !== 'held') return;
    if (secret.subject.kind !== 'leader' || secret.subject.leaderId !== opponentLeaderId) return;
    if (SECRET_CLASS_BY_TYPE[secret.type] !== 'criminal') return;
    if (mapSecretTypeToTrialCharge(secret.type) !== trial.charge) return;

    const label = turnLabel(s);
    set({
      trials: s.trials.map(t =>
        t.id === trialId
          ? { ...t, playerPrep: applyPresentSecretEvidence(t.playerPrep, secret.potency), consumedSecretIds: [...t.consumedSecretIds, secret.id] }
          : t
      ),
      secrets: s.secrets.map(sec => sec.id === secretId ? { ...sec, status: 'spent' as const } : sec),
      log: [...s.log, mkLog(label, `You present damning evidence before the court.`, 'good')],
      ...bumpActions(s),
    });
  },

  secureTrialWitness: (trialId) => {
    const s = get();
    const trial = s.trials.find(t => t.id === trialId);
    if (!trial || trial.status !== 'preparing' || s.turnNumber >= trial.startsSeason) return;
    if (trial.playerPrep.witnesses.length >= BALANCE.trials.prep.secureWitnessMaxSlots) return;
    if (s.denarii < BALANCE.trials.prep.secureWitnessCostDenarii) return;

    const pool = CLIENT_NAMES.publicSupport;
    const used = trial.playerPrep.witnesses.map(w => w.name);
    const available = pool.filter(n => !used.includes(n));
    const witnessRng = actionRng(`witness:${trialRngKey(trial)}`);
    const witnessName = available.length > 0
      ? available[Math.floor(witnessRng() * available.length)]
      : `${pool[Math.floor(witnessRng() * pool.length)]} (the Younger)`;

    const label = turnLabel(s);
    set({
      denarii: s.denarii - BALANCE.trials.prep.secureWitnessCostDenarii,
      trials: s.trials.map(t =>
        t.id === trialId ? { ...t, playerPrep: applySecureWitness(t.playerPrep, witnessName) } : t
      ),
      log: [...s.log, mkLog(label, `${witnessName} agrees to testify.`, 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: BALANCE.trials.prep.secureWitnessCostDenarii }),
    });
  },

  prepareTrialOration: (trialId) => {
    const s = get();
    const trial = s.trials.find(t => t.id === trialId);
    if (!trial || trial.status !== 'preparing' || s.turnNumber >= trial.startsSeason) return;
    const usesSoFar = trial.playerPrep.actionsUsed.filter(a => a === 'prepare_oration').length;
    if (usesSoFar >= BALANCE.trials.prep.prepareOrationMaxUses) return;
    if (s.fides < BALANCE.trials.prep.prepareOrationCostFides) return;
    const speaker = s.family.find(c => c.id === trial.speakerId);
    if (!speaker) return;

    const label = turnLabel(s);
    set({
      fides: s.fides - BALANCE.trials.prep.prepareOrationCostFides,
      trials: s.trials.map(t =>
        t.id === trialId ? { ...t, playerPrep: applyPrepareOration(t.playerPrep, effectiveSkill(speaker, 'rhetoric')) } : t
      ),
      log: [...s.log, mkLog(label, `${speaker.name} rehearses the oration.`, 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: BALANCE.trials.prep.prepareOrationCostFides }),
    });
  },

  invokeTrialAncestors: (trialId) => {
    const s = get();
    const trial = s.trials.find(t => t.id === trialId);
    if (!trial || trial.status !== 'preparing' || s.turnNumber >= trial.startsSeason) return;
    if (trial.playerPrep.actionsUsed.includes('invoke_ancestors')) return;

    const label = turnLabel(s);
    set({
      trials: s.trials.map(t =>
        t.id === trialId ? { ...t, playerPrep: applyInvokeAncestors(t.playerPrep, s.lifetimeDignitas, getAncestorArgumentBonus(s.house)) } : t
      ),
      log: [...s.log, mkLog(label, `You open with the record of your ancestors.`, 'good')],
      ...bumpActions(s),
    });
  },

  bribeTrialJurors: (trialId, clanId) => {
    const s = get();
    const trial = s.trials.find(t => t.id === trialId);
    if (!trial || trial.status !== 'preparing' || s.turnNumber >= trial.startsSeason) return;
    if (trial.playerPrep.bribedClanIds.includes(clanId)) return;
    if (s.denarii < BALANCE.trials.prep.bribeJurorsCostPerBlocDenarii) return;
    const clan = s.clans.find(c => c.id === clanId);
    if (!clan) return;

    const label = turnLabel(s);
    set({
      denarii: s.denarii - BALANCE.trials.prep.bribeJurorsCostPerBlocDenarii,
      trials: s.trials.map(t =>
        t.id === trialId ? { ...t, playerPrep: applyBribeJurors(t.playerPrep, clanId) } : t
      ),
      log: [...s.log, mkLog(label, `You quietly buy the ${clan.name} bloc.`, 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: BALANCE.trials.prep.bribeJurorsCostPerBlocDenarii }),
    });
  },

  bribeTrialPraetor: (trialId) => {
    const s = get();
    const trial = s.trials.find(t => t.id === trialId);
    if (!trial || trial.status !== 'preparing' || s.turnNumber >= trial.startsSeason) return;
    if (trial.playerPrep.praetorBribed) return;
    if (s.denarii < BALANCE.trials.prep.bribePraetorCostDenarii) return;

    const label = turnLabel(s);
    set({
      denarii: s.denarii - BALANCE.trials.prep.bribePraetorCostDenarii,
      trials: s.trials.map(t =>
        t.id === trialId ? { ...t, playerPrep: applyBribePraetor(t.playerPrep) } : t
      ),
      log: [...s.log, mkLog(label, `Coin changes hands with the presiding Praetor.`, 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: BALANCE.trials.prep.bribePraetorCostDenarii }),
    });
  },

  intimidateTrialWitness: (trialId) => {
    const s = get();
    const { getUnlockedAssetActions } = require('../engine/assetEngine');
    const trial = s.trials.find(t => t.id === trialId);
    if (!trial || trial.status !== 'preparing' || s.turnNumber >= trial.startsSeason) return;
    if (trial.playerPrep.actionsUsed.includes('intimidate_witness')) return;
    if (!getUnlockedAssetActions(s.ownedAssets).includes('intimidate_witness')) return;
    if (s.denarii < BALANCE.trials.prep.intimidateWitnessCostDenarii) return;

    const label = turnLabel(s);
    set({
      denarii: s.denarii - BALANCE.trials.prep.intimidateWitnessCostDenarii,
      trials: s.trials.map(t =>
        t.id === trialId
          ? {
              ...t,
              playerPrep: applyIntimidateWitness(t.playerPrep),
              npcStrength: Math.max(0, t.npcStrength - BALANCE.trials.prep.intimidateWitnessNpcStrengthReduction),
            }
          : t
      ),
      log: [...s.log, mkLog(label, `A key witness for the other side suddenly recalls urgent business elsewhere.`, 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: BALANCE.trials.prep.intimidateWitnessCostDenarii }),
    });
  },

  selectTrialForBasilica: (trialId) => set({ selectedTrialId: trialId }),
  requestSection: (section) => set({ sectionRequest: section }),
  requestSheet: (sheet) => set({ sheetRequest: sheet }),
  requestCuriaBillTarget: (billId) => set({ curiaBillTargetRequest: billId }),

  // ─── Trial day: the beat engine (Phase 4, Chunk P4-E) ──────────────────────

  answerTrialBeat: (trialId, beatId, responseId) => {
    const s = get();
    const trial = s.trials.find(t => t.id === trialId);
    if (!trial || trial.status !== 'in_session' || !trial.session) return;
    if (trial.session.beatIds[trial.session.currentBeatIndex] !== beatId) return;

    const beat = getTrialBeat(beatId);
    const response = beat?.responses.find(r => r.id === responseId);
    const speaker = s.family.find(c => c.id === trial.speakerId);
    if (!beat || !response || !speaker) return;

    const { succeeded, swing } = evaluateBeatResponse(response, speaker, trial);
    const advancedTrial = applyBeatOutcome(trial, beat, response, succeeded, swing);
    const sessionDone = !advancedTrial.session || advancedTrial.session.currentBeatIndex >= advancedTrial.session.beatIds.length;

    if (sessionDone) {
      set(concludeTrialSession(s, advancedTrial));
    } else {
      set({ trials: s.trials.map(t => t.id === trialId ? advancedTrial : t) });
    }
  },

  fastResolveTrialSession: (trialId) => {
    const s = get();
    const trial = s.trials.find(t => t.id === trialId);
    if (!trial || trial.status !== 'in_session' || !trial.session) return;
    const speaker = s.family.find(c => c.id === trial.speakerId);
    if (!speaker) return;

    let working = trial;
    while (working.session && working.session.currentBeatIndex < working.session.beatIds.length) {
      const beatId = working.session.beatIds[working.session.currentBeatIndex];
      const beat = getTrialBeat(beatId);
      if (!beat) break; // shouldn't happen — the id was drawn from this same library
      const { response, succeeded, swing } = pickBestResponse(beat, speaker, working);
      working = applyBeatOutcome(working, beat, response, succeeded, swing);
    }

    set(concludeTrialSession(s, working));
  },

  // ─── Birth ──────────────────────────────────────────────────────────────────

  confirmBirthNaming: (name) => {
    const s = get();
    if (!s.pendingBirthNaming) return;
    const { role, inheritedTraits, baseSkills, parentIds } = s.pendingBirthNaming;

    const child: import('../models/character').Character = {
      id: `child-${s.turnNumber}-${s.family.length}`,
      name,
      role,
      isPlayer: false,
      age: 0,
      skills: baseSkills,
      traits: heldTraits(inheritedTraits, 'birth'),
      loyalty: 100,
      officeId: null,
      heldOffices: [],
      corruptionScore: 0,
      reputationScores: {},
      formalImperium: 0,
      militaryImperium: 0,
      raisedLegions: [],
      veterans: [],
      // Child growth curve (2026-07) — marks this as a NEW-system child;
      // see Character.parentIds's own doc comment.
      parentIds,
    };

    // portrait-fixes.md Chunk 6 — a newborn is never a bespoke-override
    // character (those are the 4 fixed starting-family ids), so it always
    // gets a real archetype variant assignment.
    const { variant, cycles } = portraitAssets.assignVariant(
      'house', genderForCharacter(child), s.portraitVariantCycles,
      actionRng('newbornPortrait'),
    );
    const childWithPortrait = { ...child, portraitVariant: variant };

    const label = turnLabel(s);
    set({
      family: [...s.family, childWithPortrait],
      pendingBirthNaming: null,
      portraitVariantCycles: cycles,
      log: [...s.log, mkLog(label, `${name} is born into the ${s.gensPlural}.`, 'good')],
    });
  },

  dismissBirthNaming: () => set({ pendingBirthNaming: null }),

  // ─── Events ─────────────────────────────────────────────────────────────────

  chooseInCase: (defId, choiceId) => {
    const s = get();
    const pkg = (require('../engine/eventEngine') as typeof import('../engine/eventEngine'))
      .getEventPackage(defId);
    if (!pkg) return;
    const { stepCase } = require('../engine/caseEngine') as typeof import('../engine/caseEngine');
    const step = stepCase(pkg, choiceId, s, () => actionRng(`event:${pkg.id}`));
    if (!step) return; // locked
    applyPackageStep(step, set, get);
  },

  resolveEvent: (choiceId, previewClientName) => {
    const s = get();
    if (!s.activeEvent) return;

    const pkg = (require('../engine/eventEngine') as typeof import('../engine/eventEngine'))
      .getEventPackage(s.activeEvent.defId);
    if (!pkg) {
      set({ activeEvent: null });
      return;
    }
    const { stepPackage } = require('../engine/packageStep') as typeof import('../engine/packageStep');
    const step = stepPackage(pkg, s.activeEvent, choiceId, s,
      () => actionRng(`event:${pkg.id}`), previewClientName);
    if (!step) return; // locked
    applyPackageStep(step, set, get);
    applyCodeConsequences(pkg.id, choiceId);
  },

  dismissEvent: () => {
    const s = get();
    const nextEvent = s.pendingEvents[0] ?? null;
    const remainingPending = s.pendingEvents.slice(1);
    set({ activeEvent: nextEvent, pendingEvents: remainingPending });
  },

  // ─── Log ────────────────────────────────────────────────────────────────────

  addLog: (text, type = 'neutral') => {
    const s = get();
    set({ log: [...s.log, mkLog(turnLabel(s), text, type)] });
  },

  addCursusLog: (text, type = 'neutral') => {
    const s = get();
    set({ cursusLog: [...s.cursusLog, mkLog(turnLabel(s), text, type)] });
  },

  // ─── Cursus — family member campaigns ───────────────────────────────────────

  declareFamilyCampaign: (characterId, officeId) => {
    const s = get();
    if (s.tribuneCandidateId === characterId || officeId === 'dictator') return null;
    const candidate = s.family.find(c => c.id === characterId);
    if (candidate?.officeId) return null;
    const refused = candidate ? refusalOf(s, candidate, { kind: 'office', officeId }) : null;
    if (refused) return refused;
    if (omenInterrupts({ kind: 'candidacy', characterId, officeId })) return null;
    beginCandidacy(characterId, officeId);
    return null;
  },

  nameDictator: (candidateId) => {
    const s = get();
    const named = nameDictator(s, candidateId);
    if (!named) return;
    const name = sittingDictator(named)?.name;
    set({ ...named, log: [...s.log, mkLog(turnLabel(s), `Your consul names ${name} Dictator.`, 'good')] });
  },

  // ─── Office actions (Chunk 1B) ───────────────────────────────────────────────

  takeOfficeAction: (actionId, characterId, targetContext) => {
    const s = get();

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { resolveOfficeAction } = require('../engine/officeActionEngine') as typeof import('../engine/officeActionEngine');
    const result = resolveOfficeAction(
      actionId, characterId, s,
      lazyActionRng(`office:${actionId}:${targetContext?.leaderId ?? ''}`),
      targetContext,
    );

    if (result.blocked) {
      console.warn(`[takeOfficeAction] Blocked: ${result.blockedReason}`);
      return;
    }

    const { blocked: _b, blockedReason: _br, logMsg, ...statePatch } = result;

    // Look up action name and compose result text for the modal
    const { OFFICES: _offices, TRIBUNE_OFFICE: _tribune } = require('../data/offices');
    const _allActions: any[] = [
      ..._offices.flatMap((o: any) => o.inOfficeActions ?? []),
      ...(_tribune?.inOfficeActions ?? []),
    ];
    const _actionDef = _allActions.find((a: any) => a.id === actionId);
    const _actionName = _actionDef?.name ?? actionId;
    const _resultText = logMsg ?? _actionDef?.desc ?? 'The action has been carried out.';

    // Post-process: sync flag-driven fields to direct GameState fields.
    // applyEffectString writes to state.flags; some flags have a corresponding
    // direct field that engines read (avoiding flag-string lookups in hot paths).
    const flags = (statePatch.flags ?? s.flags) as Record<string, unknown>;
    const syncedPatch: Partial<GameState> = {};

    // invoke-consular-authority sets flag + direct fields
    if (flags['consulAuthorityActive'] === true && !s.consulAuthorityActive) {
      syncedPatch.consulAuthorityActive = true;
      syncedPatch.consulAuthoritySeasonsRemaining = 2;
    }

    // pack-senate and lectio-senatus set the 'senate-packed' flag
    if (flags['senate-packed'] === true && !s.senatePacked) {
      syncedPatch.senatePacked = true;
    }

    // depose-fellow-tribune sets flag to false
    if (flags['npcTribuneActive'] === false) {
      syncedPatch.npcTribuneActive = false;
    }

    // Recompute computed flags after all patches applied
    const mergedForRecompute: GameState = { ...s, ...statePatch, ...syncedPatch };
    const computedFlagsPatch = recomputeComputedFlags(mergedForRecompute);

    const label = turnLabel(s);
    set({
      ...statePatch,
      ...syncedPatch,
      ...computedFlagsPatch,
      lastOfficeActionResult: { actionName: _actionName, text: _resultText },
      ...(logMsg
        ? { log: [...s.log, mkLog(label, logMsg, 'neutral')] }
        : {}),
      ...bumpActions(s),
      // Effect-string-driven patch can mix costs and gains; approximate "spent" as
      // the net decrease only (a net gain isn't counted as negative spend).
      ...bumpSpend(s, {
        fides:   statePatch.fides   !== undefined && statePatch.fides   < s.fides   ? s.fides   - statePatch.fides   : undefined,
        denarii: statePatch.denarii !== undefined && statePatch.denarii < s.denarii ? s.denarii - statePatch.denarii : undefined,
      }),
    });
    // A Dictator's own action may end the emergency in his last season.
    const after = get();
    const synced = syncDictatorPower(syncRefusal(after));
    if (synced !== after) {
      set({
        flags: synced.flags,
        dictatorOverstayerId: synced.dictatorOverstayerId,
        dictatorOverstaySeasons: synced.dictatorOverstaySeasons,
      });
    }
  },

  declareTribuneCandidate: (characterId) => {
    const s = get();

    const character = s.family.find(c => c.id === characterId);
    if (!character) {
      console.warn(`[declareTribuneCandidate] Character ${characterId} not found.`);
      return null;
    }

    if (s.familyRank === 'patrician') {
      console.warn('[declareTribuneCandidate] A patrician cannot be Tribune of the Plebs.');
      return null;
    }

    // Block: character already holds another office.
    if (character.officeId) {
      console.warn(`[declareTribuneCandidate] ${character.name} already holds an office.`);
      return null;
    }

    // Block: no man stands in both races.
    if (s.campaigning && s.campaigningCharacterId === characterId) {
      console.warn(`[declareTribuneCandidate] ${character.name} is already standing for office.`);
      return null;
    }

    // Block: a candidacy is already pending
    if (s.tribuneCandidateId !== null) {
      console.warn(`[declareTribuneCandidate] Tribune candidacy already pending for ${s.tribuneCandidateId}`);
      return null;
    }

    const refused = refusalOf(s, character, { kind: 'office', officeId: 'tribune' });
    if (refused) return refused;

    if (omenInterrupts({ kind: 'candidacy', characterId, officeId: 'tribune' })) return null;
    beginCandidacy(characterId, 'tribune');
    return null;
  },

  answerOmen: (answer) => {
    const s = get();
    const pending = s.pendingOmen;
    if (!pending) return;
    const { omen, action } = pending;
    const heeded = answer === 'heed';
    const sides = action.kind === 'battle' ? engagementSides(s, action.engagementId) : null;
    const answered = answerOmen(s, omen, omenParties(s, action), answer, action);
    // Said at once, and again in the season's report.
    const shaped = answered.pendingTraitReports?.slice(s.pendingTraitReports?.length ?? 0) ?? [];
    const lines = [...(heeded ? ['You heed the omen and put it off.'] : []), ...shaped];
    set({
      ...answered,
      pendingOmen: null,
      ...(lines.length && { log: [...s.log, ...lines.map(line => mkLog(turnLabel(s), line, 'neutral'))] }),
      // A put-off battle is gone: neither army moves, and an attack of ours is
      // not left standing as an order.
      ...(heeded && action.kind === 'battle' && {
        pendingEngagements: s.pendingEngagements.filter(e => e.id !== action.engagementId),
        ...(sides?.romeAttacks && {
          armies: s.armies.map(a => (a.id === sides.rome.id ? { ...a, ordersThisSeason: null } : a)),
        }),
      }),
    });
    if (heeded) return;
    // Not through the store actions: a refusal already passed is not asked again.
    switch (action.kind) {
      case 'candidacy': beginCandidacy(action.characterId, action.officeId); break;
      case 'battle': (action.field ? beginTakeTheField : beginAbstractBattle)(action.engagementId); break;
      case 'campaign': beginCampaign(action.provinceId, action.type, action.volunteerId); break;
      case 'march':
        beginMarch(action.armyId, action.destinationRegionId, action.forcedMarch, action.raiding);
        break;
      case 'marriage': beginMarriage(action.leaderId, action.relativeId); break;
    }
  },

  clearOfficeActionResult: () => set({ lastOfficeActionResult: null }),

  // ── Phase 1 — Agenda tablet (P1-A) ───────────────────────────────────────────
  // These are the complete implementations. Auto-open is derived from state shape
  // in App.tsx (P1-C), not a store action, so no stub-replacement is needed later.

  showAgenda: () => {
    const s = get();
    set({ agendaVisible: true, agendaViewedTurn: s.turnNumber });
  },

  dismissAgenda:     () => set({ agendaVisible: false }),
  requestNavigation: (target) => set({ uiNavRequest: target }),
  clearNavRequest:   () => set({ uiNavRequest: null }),

  // ── Phase 1 — Season ledger + autosave (P1-D) ─────────────────────────────

  loadGame: (savedState) => {
    // portrait-fixes.md Chunk 6 hotfix — a save (or an in-memory session)
    // predating variant assignment has leaders/family members with no
    // portraitVariant at all; back them onto a real assignment on load
    // rather than leaving them to PortraitRoundel's id-hash fallback.
    const {
      clans: backfilledClans,
      family: backfilledFamily,
      cycles: backfilledPortraitVariantCycles,
    } = backfillMissingPortraitVariants(
      savedState.clans ?? INITIAL_STATE.clans,
      savedState.family,
      savedState.portraitVariantCycles,
      deriveRng(savedState.rngSeed, savedState.turnNumber, 'portraits'),
    );

    const converted = convertAmbitions(
      convertFamilyLoyalty(convertFamilyTraits(backfillParents(backfilledFamily))), convertClanTraits(backfilledClans),
    );
    const people = assignAmbitions(converted.family, converted.clans, savedState.rngSeed);

    set({
    ...INITIAL_STATE,
    ...savedState,
    ...migrateLawIds(savedState.activeLaws ?? [], savedState.bills ?? INITIAL_STATE.bills),
    // v2 ticket 45 — the dictatorship is no longer elected; a race for it has
    // no assembly to count it.
    campaigning: savedState.campaigning === 'dictator' ? null : savedState.campaigning,
    clans: people.clans,
    family: people.family,
    portraitVariantCycles: backfilledPortraitVariantCycles,
    // Campaign Map plan, Chunk C1 — the `provinces` field was renamed to
    // `cities`. A save written before this rename has a `provinces` key and
    // no `cities` key at all, so the top-level `...savedState` spread above
    // leaves `cities` at its INITIAL_STATE default (losing every city's
    // relationship/governor/asset progress) unless backfilled here from the
    // old key — same per-field migration pattern as every other backfill in
    // this function.
    // July 2026 fixes, Chunk E — each city's ownedAssets also gets a
    // per-element migration here: CityAssetOwned.tier (1|2) was renamed to
    // OwnedAsset.currentTier (1|2|3) when province assets were unified onto
    // Latium's richer shape. A pre-Chunk-E save's city assets still carry
    // the old `tier` field only — backfilled so a save's tier-2 asset reads
    // as "at its current max, upgrade to 3 available" (per the plan), not
    // silently invisible to calcCityAssetBonuses/HoldingsPanel.
    cities: (savedState.cities ?? (savedState as any).provinces ?? INITIAL_STATE.cities).map((c: any) => ({
      ...c,
      ownedAssets: (c.ownedAssets ?? []).map((a: any) => ({
        ...a,
        currentTier: a.currentTier ?? a.tier ?? 1,
      })),
    })),
    // Campaign Map plan, Chunk C3 — a save written during C1/C2 has a real
    // `theatre` object (controllers/contested) but no `musteredThisYear` key
    // at all; the top-level spread above only backfills a WHOLLY missing
    // field, not a missing key inside one that's already present, so it's
    // backfilled per-field here (same pattern as `wars` above).
    theatre: {
      ...savedState.theatre,
      musteredThisYear: savedState.theatre?.musteredThisYear ?? buildInitialTheatreState().musteredThisYear,
    },
    // P3-A — a save written before phase/ignitedYear/endedYear/terminalOutcome
    // existed on WarState has wars entries missing them; the top-level
    // INITIAL_STATE spread above only backfills whole missing FIELDS, not
    // missing keys inside an array's elements, so each war is normalised here.
    wars: (savedState.wars ?? []).map(w => ({
      ...w,
      // Approximation only — a pre-P3-A save has no record of the true
      // ignition/end year, so both fall back to "now" / unknown.
      phase: w.phase ?? phaseForYear(savedState.year, w.warScore),
      ignitedYear: w.ignitedYear ?? savedState.year,
      endedYear: w.endedYear ?? null,
      terminalOutcome: w.terminalOutcome ?? null,
      // P3-B — same approximation-only treatment as the P3-A fields above.
      peaceOffered: w.peaceOffered ?? false,
      lastFundingOfferTurn: w.lastFundingOfferTurn ?? (savedState.turnNumber - BALANCE.war.funding.recurTurns),
    })),
    // P3-D — a pre-P3-D save has no cadetBranch at all; generate one now so
    // an in-progress legacy run gains the extinction safety net immediately
    // rather than only the first time resolveDeathNotice lazily regenerates
    // one (which works too, but leaves evt-cadet-visit tracking nothing
    // until extinction actually happens).
    cadetBranch: savedState.cadetBranch ?? generateCadet((savedState as any).gensName ?? 'Junia', deriveRng(savedState.rngSeed, 0, 'cadet')),
    // Phase 4, Chunk P4-F — see backfillLegacyObjectives's doc comment.
    legacyObjectives: backfillLegacyObjectives(savedState.legacyObjectives),
    // Phase 4, Chunk P4-G — a save written before the Claudius arc existed
    // has no secret-claudius-arc entry at all; inject it now so an
    // in-progress pre-P4-G run still gets the arc (design invariant 9).
    // Guarded on the id alone — there is no earlier mechanism that could
    // have "resolved" a Secret that didn't yet exist, so id-presence is a
    // complete check, not just a first-pass approximation.
    secrets: (savedState.secrets ?? []).some(sec => sec.id === CLAUDIUS_ARC_SECRET_ID)
      ? savedState.secrets
      : [
          ...(savedState.secrets ?? []),
          buildClaudiusStartingSecret(
            savedState.family.find(c => c.isPlayer)?.id ?? 'pc-1',
            savedState.turnNumber
          ),
        ],
    // Phase 4, Chunk P4-C — a pre-P4-C save has the old `trialQueue: Trial[]`
    // shape (and no `trials` key at all — `...savedState` above only
    // overrides trials if the key is actually present in the parsed JSON).
    // Same per-element migration pattern as the `wars` block above.
    // Purchased defenseStrength is never lost (design invariant 9) —
    // convertLegacyTrial seeds playerPrep.logos from it directly.
    // Phase 4, Chunk P4-D — a pre-P4-D save's `trials` may already exist
    // (post-P4-C) but with the old flat `playerPrep: {totalStrength,
    // actionsUsed}` shape. normalizePlayerPrep backfills the sectioned shape,
    // seeding the raw preserved number into `logos` (same choice as
    // convertLegacyTrial/turnSequencer's NPC-trigger baseline, for the same
    // reason — an undifferentiated flat bonus has no section it more
    // naturally belongs to).
    // Phase 4, Chunk P4-E — `session` didn't exist before this chunk, and no
    // prior chunk ever actually assigned status: 'in_session' (P4-C/D always
    // resolved synchronously) — a pre-P4-E save can only have 'preparing' or
    // 'resolved' trials, so `session: t.session ?? null` is a plain
    // backfill. The defensive `status` reset below only matters if a shape
    // ever regresses this invariant later (an in_session trial with no live
    // session would otherwise be stuck forever with no UI able to reach it) —
    // resetting to 'preparing' lets turnSequencer just redraw it next season.
    trials: (savedState.trials ?? (((savedState as any).trialQueue ?? []) as any[]).map(legacy =>
      convertLegacyTrial(
        legacy,
        savedState.turnNumber,
        savedState.clans,
        savedState.family.find(c => c.isPlayer)?.id ?? 'pc-1'
      )
    )).map((t: any) => ({
      ...t,
      playerPrep: normalizePlayerPrep(t.playerPrep),
      session: t.session ?? null,
      status: (t.status === 'in_session' && !t.session) ? 'preparing' : t.status,
    })),
    // Always reset transient UI state — these must not be loaded from disk
    gameStarted:   true,
    debugMode:     false,
    agendaVisible: false,
    uiNavRequest:  null,
    selectedTrialId: null,
    curiaBillTargetRequest: null,
    sectionRequest: null,
    sheetRequest: null,
    pendingOmen:  null,
    // The open event survives a reload, so it shows the same card again.
    activeEvent:   savedState.activeEvent ? toCurrentEvent(savedState.activeEvent) : null,
    pendingEvents: (savedState.pendingEvents ?? []).map(toCurrentEvent),
    cases:         savedState.cases ?? [],
    caseWork:      savedState.caseWork ?? [],
    senateActed:   savedState.senateActed ?? false,
    staff:         assignStaffAmbitions(savedState.staff ?? [], savedState.rngSeed, savedState),
    staffSearches: savedState.staffSearches ?? [],
    });

    // A milestone passed before its trait was ever given pays it now. Nothing
    // else would open the card before the next season's end, so open it here.
    const owed = grantMilestoneTraits(get()).state;
    if (owed !== get()) {
      const [next, ...rest] = owed.pendingEvents;
      set(owed.activeEvent || !next ? owed : { ...owed, activeEvent: next, pendingEvents: rest });
    }
  },

  tickLastActive: () => set({ lastActiveAt: Date.now() }),


  // ─── Provinciae ─────────────────────────────────────────────────────────────

  updateCityPolicy: (cityId, policy) => {
    set((s) => ({
      cities: s.cities.map(p =>
        p.id === cityId && p.playerGovernor
          ? { ...p, playerGovernor: { ...p.playerGovernor, policy } }
          : p
      ),
      ...bumpActions(s),
    }));
  },

  proposeIncorporationBill: (provinceId) => {
    const s = get();
    const city = s.cities.find(p => p.id === provinceId);
    if (!city || !city.incorporationBillAvailable) return;
    const def = getCityDefinition(provinceId);
    if (!def) return;
    const bill = buildIncorporationBill(city, def);
    if (s.bills.some(b => b.name === bill.name)) return;
    get().submitBill(bill);
  },

  proposeDeclareWarBill: (provinceId) => {
    const s = get();
    const city = s.cities.find(p => p.id === provinceId);
    if (!city || city.status !== 'foreign') return;
    const def = getCityDefinition(provinceId);
    if (!def || def.clientOf) return;
    if (getRelationshipTier(city.relationshipScore) !== 'hostile') return;
    const enemyId = getForeignWarTargetEnemyId(def);
    if (s.wars.some(w => w.active && w.enemyId === enemyId)) return;
    const bill = buildDeclareWarBill(city, def);
    if (s.bills.some(b => b.name === bill.name)) return;
    get().submitBill(bill);
  },

  askCaptain: (characterId) => refusalFrom(get(), characterId, { kind: 'command' }),

  seekAmbassadorPosting: (provinceId) => {
    const s = get();
    const city = s.cities.find(p => p.id === provinceId);
    if (!city || city.playerAmbassador) return null;
    if (city.status !== 'unincorporated' && city.status !== 'foreign') return null;
    const def = getCityDefinition(provinceId);
    if (!def) return null;
    const character = s.family.find(c => c.id === s.selectedCharacterId) ?? s.family.find(c => c.isPlayer);
    if (!character) return null;
    const bill = buildAmbassadorPostingBill(city, def, character.id, character.name);
    if (s.bills.some(b => b.name === bill.name)) return null;
    const refused = refusalFrom(s, character.id, { kind: 'embassy' });
    if (refused) return refused;
    get().submitBill(bill);
    return null;
  },

  resolveAmbassadorAction: (provinceId, actionId) => {
    const s = get();
    const city = s.cities.find(p => p.id === provinceId);
    if (!city || !city.playerAmbassador) return;

    if (city.playerAmbassador.actionsUsedThisTurn.includes(actionId)) return;

    const result = engineResolveAmbassadorAction(actionId, city, 0);
    if (!result.success) return;

    const label = turnLabel(s);
    const rp = result.resourcePatch;

    // July 2026 fixes, Chunk D — cultural_exchange's guaranteed city-event
    // fire, on top of (not instead of) the passive per-season roll: it's a
    // deliberate, paid action, so it should never buy nothing. Only fires if
    // no city event is already active (mirrors rollCityEventTick's own guard).
    const queuedEvent = actionId === 'cultural_exchange' && !s.activeCityEvent
      ? getEventsForContext('ambassador', city)
      : [];
    const newActiveCityEvent = queuedEvent.length > 0
      ? { defId: pickCityEvent(queuedEvent, actionRng(`ambassador:${provinceId}`)())!.id, cityId: provinceId }
      : s.activeCityEvent;

    // July 2026 fixes, Chunk D — corrupt_dealing's resourcePatch.corruption
    // was silently dropped here (only fides/denarii were ever applied),
    // so "at a cost to Rome's standing" never actually cost anything. Applies
    // to the posted ambassador's own corruptionScore, clamped 0-100 same as
    // every other corruptionScore mutation in this codebase.
    const ambassadorCharacterId = city.playerAmbassador!.characterId;

    set({
      ...(rp.fides   !== undefined ? { fides:   Math.max(0, s.fides   + rp.fides)   } : {}),
      ...(rp.denarii !== undefined ? { denarii: Math.max(0, s.denarii + rp.denarii) } : {}),
      family: rp.corruption !== undefined
        ? s.family.map(c =>
            c.id === ambassadorCharacterId
              ? { ...c, corruptionScore: Math.max(0, Math.min(100, c.corruptionScore + rp.corruption!)) }
              : c
          )
        : s.family,
      cities: s.cities.map(p =>
        p.id === provinceId
          ? {
              ...p,
              ...result.cityPatch,
              playerAmbassador: p.playerAmbassador
                ? {
                    ...p.playerAmbassador,
                    ...result.cityPatch.playerAmbassador,
                    actionsUsedThisTurn: [
                      ...p.playerAmbassador.actionsUsedThisTurn,
                      actionId,
                    ],
                  }
                : null,
            }
          : p
      ),
      activeCityEvent: newActiveCityEvent,
      log: [...s.log, mkLog(label, result.logMessage, 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, {
        fides:   rp.fides   !== undefined && rp.fides   < 0 ? -rp.fides   : undefined,
        denarii: rp.denarii !== undefined && rp.denarii < 0 ? -rp.denarii : undefined,
      }),
    });
  },

  // July 2026 fixes, Chunk D — resolves state.activeCityEvent (fired by
  // cityEngine.rollCityEventTick's passive season tick, or cultural_exchange's
  // guaranteed fire above). Mirrors resolveEvent's shape but scoped to a
  // specific city and the city effect grammar — doesn't count
  // against the season action budget (bumpActions/bumpSpend), same as
  // resolveEvent itself: responding to an event that already fired isn't a
  // new player-initiated action.
  resolveCityEventChoice: (optionId) => {
    const s = get();
    if (!s.activeCityEvent) return;

    const { getEventPackage } = require('../engine/eventEngine') as typeof import('../engine/eventEngine');
    const { stepCity } = require('../engine/packageStep') as typeof import('../engine/packageStep');
    const pkg = getEventPackage(s.activeCityEvent.defId);
    const choice = pkg && isCityEvent(pkg) ? pkg.cards[0].choices.find(c => c.id === optionId) : undefined;
    if (!pkg || !choice || !s.cities.some(c => c.id === s.activeCityEvent!.cityId)) {
      set({ activeCityEvent: null });
      return;
    }

    // Null when the choice is locked; the card stays up.
    const step = stepCity(pkg, optionId, s);
    if (!step) return;
    const resultText = step.result.text ?? choice.success.text ?? choice.label;
    set({
      ...step.patch,
      activeCityEvent: null,
      log: [...s.log, mkLog(turnLabel(s), resultText, 'neutral')],
    });
  },

  dismissCityEvent: () => set({ activeCityEvent: null }),


  recruitCityClient: (cityId, clientId) => {
    const s = get();
    const city = s.cities.find(p => p.id === cityId);
    if (!city) return;

    const clientDef = getCityClientDef(clientId);
    if (!clientDef) return;

    if (city.localSupport < clientDef.supportRequired) return;
    if (city.relationshipScore < clientDef.relationshipRequired) return;

    if (s.clients.some(c => c.provincialClientDefId === clientId)) return;

    if (s.fides < 20) return;

    if (s.clients.length >= getClientLimit(s.house)) return;

    const label = turnLabel(s);
    // July 2026 fixes, Chunk D — resourceBonus/skillBonus used to be
    // descriptive-only (bonus: {} below, always empty): computeTotalClientBonuses
    // reads exactly these ClientBonus keys (gold/fides feed resourceEngine's
    // season income calc; rhetoricalBonus/martialBonus/intrigusBonus now feed
    // eventEngine.getEventCheckSkill's skill checks), so populating it here
    // makes every provincial client's stated bonus real. auctoritas has no
    // skill-check consumer anywhere in the engine (SkillCheck only ever
    // checks rhetoric/martial/intrigus) — left out, same as it's always been.
    const bonus: Record<string, number> = {};
    if (clientDef.resourceBonus?.goldPerTurn)   bonus.gold  = clientDef.resourceBonus.goldPerTurn;
    if (clientDef.resourceBonus?.gratiaPerTurn) bonus.fides = (bonus.fides ?? 0) + clientDef.resourceBonus.gratiaPerTurn;
    if (clientDef.skillBonus?.rhetoric)  bonus.rhetoricalBonus = clientDef.skillBonus.rhetoric;
    if (clientDef.skillBonus?.martial)   bonus.martialBonus    = clientDef.skillBonus.martial;
    if (clientDef.skillBonus?.intrigus)  bonus.intrigusBonus   = clientDef.skillBonus.intrigus;

    const newClient = {
      id: `provincial-${clientId}-${Date.now()}`,
      name: clientDef.name,
      type: 'provincial' as any,
      flavourTitle: 'Provincial Client',
      flavourText: clientDef.bonusDescription,
      bonus,
      acquiredTurn: s.turnNumber,
      isProvincialClient: true,
      provincialClientDefId: clientId,
    };

    set({
      clients: [...s.clients, newClient as any],
      fides: s.fides - 20,
      log: [...s.log, mkLog(label, `${clientDef.name} joins the ${s.gensPlural} as a provincial client.`, 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { fides: 20 }),
    });
  },

  updateCities: (cities) => set({ cities }),

  // ── Campaign Map plan, Chunk C2 — armies ──────────────────────────────────

  spawnArmy: (army) => {
    set(s => ({ armies: [...s.armies, army] }));
  },

  combineArmies: (armyIdA, armyIdB) => {
    const s = get();
    const a = s.armies.find(ar => ar.id === armyIdA);
    const b = s.armies.find(ar => ar.id === armyIdB);
    if (!a || !b) return;

    const martialOf = (commanderId: string | null) =>
      commanderId ? effectiveSkill(s.family.find(c => c.id === commanderId), 'martial') : 0;

    const merged = engineCombineArmies(a, b, martialOf(a.commanderId), martialOf(b.commanderId), `army-${Date.now()}`);
    if (!merged) return;

    const label = turnLabel(s);
    set({
      armies: [...s.armies.filter(ar => ar.id !== armyIdA && ar.id !== armyIdB), merged],
      log: [...s.log, mkLog(label, `${a.name} and ${b.name} combine into ${merged.name}.`, 'neutral')],
    });
  },

  divideArmy: (armyId, unitIds, newCommanderId = null) => {
    const s = get();
    const army = s.armies.find(ar => ar.id === armyId);
    if (!army) return null;

    const result = engineDivideArmy(army, unitIds, `army-${Date.now()}`, newCommanderId);
    if (!result) return null;
    const [remaining, split] = result;

    const refused = refusalFrom(s, newCommanderId, { kind: 'command' });
    if (refused) return refused;
    const label = turnLabel(s);
    set({
      family: newCommanderId ? givenArmy(s, newCommanderId, split.name) : s.family,
      armies: [...s.armies.filter(ar => ar.id !== armyId), remaining, split],
      log: [...s.log, mkLog(label, `${army.name} divides — ${split.units.length} unit(s) form ${split.name}.`, 'neutral')],
    });
    return null;
  },

  assignArmyCommander: (armyId, characterId) => {
    const s = get();
    if (characterId && !s.family.some(c => c.id === characterId)) return null; // must be alive (i.e. in family)
    const army = s.armies.find(ar => ar.id === armyId);
    if (!army || army.commanderId === characterId) return null;
    const refused = refusalFrom(s, characterId, { kind: 'command' });
    if (refused) return refused;
    set({
      family: characterId ? givenArmy(s, characterId, army.name) : s.family,
      armies: s.armies.map(ar => ar.id === armyId ? { ...ar, commanderId: characterId } : ar),
    });
    return null;
  },

  setArmyStance: (armyId, stance) => {
    set(s => ({
      armies: s.armies.map(ar => ar.id === armyId ? { ...ar, stance } : ar),
    }));
  },

  // ── Campaign Map plan, Chunk C3 — Muster ─────────────────────────────────
  raiseTroops: (regionId, tier, targetArmyId) => {
    const s = get();
    const region = getRegion(regionId);
    if (!region) return;

    const paterfamilias = s.family.find(c => c.isPlayer);
    const playerHoldsOffice = familyHolds(s.family);
    const playerHoldsCommand = s.commands.some(c => c.holderOwner === 'player');

    const quote = quoteMuster(regionId, tier, s.theatre, s.cities, s.armies, s.imperium, playerHoldsOffice, playerHoldsCommand);
    if (!quote.eligible || !quote.imperiumOk) return;

    // Chunk C4 — a sanctioning command's war chest pays first, personal
    // denarii cover the rest (per the plan's own C3 forward-reference).
    const chest = spendWarChest(s.commands, houseChest(s.commands)?.id, quote.costDenarii);
    const warChestSpend = chest.spent;
    const denariiSpend = quote.costDenarii - warChestSpend;
    if (s.denarii < denariiSpend) return;

    let targetArmy: Army | null = null;
    if (targetArmyId) {
      const found = s.armies.find(a => a.id === targetArmyId);
      if (found && found.owner === 'player' && found.location === regionId) targetArmy = found;
    }

    const relationship = getRegionRelationship(s.cities, regionId);
    const unitId = `army-unit-${s.turnNumber}-${Date.now()}`;
    const newUnit = rollMusteredUnit(tier, regionId, relationship, s.turnNumber, unitId, actionRng(`muster:${regionId}:${tier}`));

    let armies: Army[];
    let armyLabel: string;
    let resultArmyId: string;
    if (targetArmy) {
      const merged: Army = { ...targetArmy, units: [...targetArmy.units, newUnit] };
      armies = s.armies.map(a => a.id === targetArmy!.id ? merged : a);
      armyLabel = merged.name;
      resultArmyId = merged.id;
    } else {
      const newArmy: Army = {
        id: `army-${s.turnNumber}-${Date.now()}`,
        name: nextLegionName(s.armies, region.displayNameLatin),
        owner: 'player',
        commanderId: null,
        location: regionId,
        stationedCityId: region.cityIds[0] ?? null,
        units: [newUnit],
        stance: 'avoid_battle',
        ordersThisSeason: null,
        fatigued: false,
        unpaidSeasons: 0,
      };
      armies = [...s.armies, newArmy];
      armyLabel = newArmy.name;
      resultArmyId = newArmy.id;
    }

    const theatre: TheatreState = {
      ...s.theatre,
      musteredThisYear: {
        ...s.theatre.musteredThisYear,
        [regionId]: (s.theatre.musteredThisYear[regionId] ?? 0) + 1,
      },
    };

    // Unsanctioned — feed the same Senate-response tracker raiseLevy drives
    // for personal levies (see senateResponseEngine.ts's Chunk C3
    // sourceArmyId branch). A response already in progress isn't restarted.
    let senateResponse = s.senateResponse;
    if (!quote.sanctioned && !senateResponse?.active) {
      senateResponse = {
        active: true,
        seasonDetected: s.turnNumber,
        phase: null,
        musterProvinceId: region.cityIds[0] ?? null,
        consularArmyStrength: calcConsularArmyStrength(s.crisisLevel, paterfamilias?.militaryImperium ?? 0),
        debateSuppressed: false,
        consularArmyArrivesOnTurn: calcConsularArmyArrivalTurn(s.turnNumber, regionId),
        sourceArmyId: resultArmyId,
      };
    }

    const label = turnLabel(s);
    const costNote = warChestSpend > 0
      ? ` (−${warChestSpend} from the war chest${denariiSpend > 0 ? `, −${denariiSpend} ${MONEY.title}` : ''})`
      : ` (−${denariiSpend} ${MONEY.title})`;
    set({
      denarii: s.denarii - denariiSpend,
      commands: chest.commands,
      armies,
      theatre,
      senateResponse,
      log: [...s.log, mkLog(label, `${armyLabel} musters a cohort in ${region.name}.${costNote}`, 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: denariiSpend }),
    });
  },

  // ── The consuls' commands and officer posts ────────────────────────────

  petitionForPost: (commandId, characterId, kind, asFavour) => {
    const s = get();
    if (!petitionOpen(s, commandId, characterId, kind)) return null;
    const refused = refusalFrom(s, characterId, { kind: 'post', post: kind });
    if (refused) return refused;
    const result = petitionForPost(s, commandId, characterId, kind, asFavour,
      actionRng(`petition:${commandId}:${characterId}`));
    if (!result) return null;
    set({
      ...result.patch,
      log: [...s.log, mkLog(turnLabel(s), result.log, result.granted ? 'good' : 'neutral')],
      ...bumpActions(s),
    });
    return null;
  },

  appointOfficer: (commandId, characterId, kind) => {
    const s = get();
    const result = appointFamily(s, commandId, characterId, kind);
    if (!result) return null;
    const refused = refusalFrom(s, characterId, { kind: 'post', post: kind });
    if (refused) return refused;
    set({ ...result.patch, log: [...s.log, mkLog(turnLabel(s), result.log, 'good')], ...bumpActions(s) });
    return null;
  },

  answerPetition: (commandId, petitionId, accept) => {
    const s = get();
    const result = answerPetition(s, commandId, petitionId, accept);
    if (!result) return;
    set({ ...result.patch, log: [...s.log, mkLog(turnLabel(s), result.log, 'neutral')], ...bumpActions(s) });
  },

  serveInRanks: (characterId) => {
    const s = get();
    const character = s.family.find(c => c.id === characterId);
    if (!character || !canServeInRanks(s, character)) return null;
    const refused = refusalFrom(s, characterId, { kind: 'service' });
    if (refused) return refused;
    set({
      family: actedFor(recordService(s.family, [characterId], s.year), characterId, 'service', s.turnNumber),
      log: [...s.log, mkLog(turnLabel(s), `${character.name} goes to serve in the ranks.`, 'neutral')],
      ...bumpActions(s),
    });
    return null;
  },

  // ── Campaign Map plan, Chunk C5 — Movement ───────────────────────────────

  issueMovementOrder: (armyId, destinationRegionId, forcedMarch, raiding = false) => {
    const s = get();
    const army = s.armies.find(a => a.id === armyId);
    if (!army || (army.owner !== 'player' && army.owner !== 'rome_state')) return;
    const commanderId = settingOut(s, army);
    // An order that could not be given draws no omen.
    if (commanderId
      && buildMovementOrder(army, s.armies, s.theatre, s.seasonIndex, destinationRegionId, forcedMarch, raiding)
      && omenInterrupts({ kind: 'march', commanderId, armyId, destinationRegionId, forcedMarch, raiding })) return;
    beginMarch(armyId, destinationRegionId, forcedMarch, raiding);
  },

  clearOrder: (armyId) => {
    set(s => ({
      armies: s.armies.map(a => a.id === armyId ? { ...a, ordersThisSeason: null } : a),
    }));
  },

  // ── Campaign Map plan, Chunk C7/C8 — Turn-end resolution & the battle bridge ─

  dismissCampaignLog: () => set({ campaignLog: null }),

  resolveEngagementAbstract: (engagementId) => {
    const s = get();
    if (!s.pendingEngagements.some(e => e.id === engagementId)) return;
    if (omenInterrupts({ kind: 'battle', engagementId, field: false })) return;
    beginAbstractBattle(engagementId);
  },

  takeTheFieldForEngagement: (engagementId) => {
    const s = get();
    if (!engagementSides(s, engagementId) || !s.family.some(c => c.isPlayer)) return;
    if (omenInterrupts({ kind: 'battle', engagementId, field: true })) return;
    beginTakeTheField(engagementId);
  },

  /** Chunk C8's tactical write-back, called from returnFromBattle when
   *  activeBattleBridgeCtx is a CampaignBattleBridgeContext. Runs
   *  engine/battle/armyBattleBridge.applyArmyBattleOutcome for BOTH sides
   *  (the enemy call's family/flags/etc mutations are discarded — Carthage
   *  generals are never state.family Characters, so applyCommanderFate
   *  no-ops for them; only its returned `.army` matters), then the SAME
   *  campaignResolver.applyPostBattleContinuation the abstract path uses for
   *  retreat/shatter/occupy — "one pathway for tactical and abstract
   *  results," per the plan's own C8 instruction. */
  resolveCampaignBattleOutcome: (battleState, outcome, ctx) => {
    const s = get();
    const romeArmy = s.armies.find(a => a.id === ctx.romeArmyId);
    if (!romeArmy) return;
    const enemyArmy = s.armies.find(a => a.id === ctx.enemyArmyId) ?? null;
    const playerId = s.family.find(c => c.isPlayer)?.id ?? '';

    const aftermathRng = battleAftermathRng(battleState.seed);
    const romeResult = applyArmyBattleOutcome({
      rng: aftermathRng,
      army: romeArmy, battleState, romeSide: 'attacker', outcome,
      turnNumber: ctx.turnNumber, playerCharacterId: playerId, heldOffices: s.heldOffices, gensName: s.gensName,
      enemyFieldedElephants: ctx.enemyFieldedElephants, command: s.commands.find(c => c.holderId === romeArmy.commanderId) ?? null,
      family: s.family, staff: s.staff, flags: s.flags, pendingEvents: s.pendingEvents,
      pendingSuccession: s.pendingSuccession, cadetBranch: s.cadetBranch, pendingEpilogue: s.pendingEpilogue, honouredDead: s.honouredDead,
    });

    const enemyResult = enemyArmy ? applyArmyBattleOutcome({
      rng: aftermathRng,
      army: enemyArmy, battleState, romeSide: 'defender', outcome,
      turnNumber: ctx.turnNumber, playerCharacterId: playerId, heldOffices: s.heldOffices, gensName: s.gensName,
      enemyFieldedElephants: false, command: null,
      family: s.family, flags: s.flags, pendingEvents: s.pendingEvents,
      pendingSuccession: s.pendingSuccession, cadetBranch: s.cadetBranch, pendingEpilogue: s.pendingEpilogue, honouredDead: s.honouredDead,
    }) : null;

    // Units the battle destroyed stay destroyed; survivors get back what
    // surprise kept from them.
    const recovered = (army: Army | null): Army | null => army && {
      ...army,
      units: army.units.map(u => ({ ...u, strength: Math.min(100, u.strength + (ctx.surpriseHeld[u.id] ?? 0)) })),
    };
    const romeAfter = recovered(romeResult.army);
    const enemyAfter = recovered(enemyResult?.army ?? null);

    const romeWon = outcome.victor === 'attacker';
    const winnerIsCampaignAttacker = ctx.romeIsCampaignAttacker ? romeWon : !romeWon;
    const winnerArmy = romeWon ? romeAfter : enemyAfter;
    const loserArmy = romeWon ? enemyAfter : romeAfter;
    const loserArmyMeta = romeWon
      ? { id: enemyArmy?.id ?? ctx.enemyArmyId, name: enemyArmy?.name ?? 'The enemy army', owner: enemyArmy?.owner ?? 'carthage' as const }
      : { id: romeArmy.id, name: romeArmy.name, owner: romeArmy.owner };
    // Flavor-only (the shatter log line): whichever side LOST this battle,
    // did battleEngine's own captainOutcomes mark its commander captured?
    // Only meaningful to the player when the loser is Rome (a Carthage
    // general's "capture" has no mechanical effect — see applyCommanderFate's
    // "not a Character, skip" precedent) but harmless to compute either way.
    const loserCommanderId = romeWon ? enemyArmy?.commanderId ?? null : romeArmy.commanderId;
    const commanderCaptured = !!loserCommanderId
      && outcome.captainOutcomes.some(c => c.characterId === loserCommanderId && c.result === 'captured');

    const armiesAfterBattle = s.armies
      .map(a => {
        if (a.id === romeArmy.id) return romeAfter;
        if (enemyArmy && a.id === enemyArmy.id) return enemyAfter;
        return a;
      })
      .filter((a): a is Army => a !== null);

    const continuation = applyPostBattleContinuation(
      {
        regionId: ctx.regionId,
        attackerArmyId: ctx.romeIsCampaignAttacker ? ctx.romeArmyId : ctx.enemyArmyId,
        defenderArmyId: ctx.romeIsCampaignAttacker ? ctx.enemyArmyId : ctx.romeArmyId,
      },
      armiesAfterBattle, s.theatre, winnerIsCampaignAttacker, winnerArmy, loserArmy, loserArmyMeta, commanderCaptured,
      aftermathRng,
    );

    const label = turnLabel(s);
    let triumphBills = s.bills;
    let triumphNotes: string[] = [];
    if (romeResult.crushingWinByCommandHolder && romeArmy.commanderId) {
      const commander = romeResult.family.find(c => c.id === romeArmy.commanderId);
      const alreadyQueued = s.bills.some(b => b.id.startsWith(`triumph-${romeArmy.commanderId}`))
        || (s.passedBills ?? []).some(b => b.id.startsWith(`triumph-${romeArmy.commanderId}`));
      if (commander && !alreadyQueued && (s.lifetimeImperium ?? 0) >= 50) {
        triumphBills = [...s.bills, buildTriumphBill(commander, s)];
        triumphNotes = [`⚔ ${commander.name} is eligible for a Triumph. A petition has been tabled in the Senate.`];
      }
    }

    // Chunk C9 — this tactical battle may resolve LATER than the season it
    // was created in, after campaignResolver step 8's once-per-season
    // momentum/warScore pass already ran. Feed the result in now. romeSide is
    // always 'attacker' per C8's design (see applyArmyBattleOutcome calls
    // above), so victor === 'attacker' means Rome won regardless of which
    // side was the campaign-layer attacker.
    const winnerPower = romeWon ? 'rome' : 'carthage';
    const wars = applyDeferredBattleToWarStanding(s.wars, continuation.armies, s.cities, winnerPower, outcome.tier);

    const award = romeWon ? victorySpoils(s, romeArmy.commanderId, outcome.tier, ctx.regionId) : null;

    set({
      ...(award && { house: award.house, lifetimeDignitas: s.lifetimeDignitas + award.dignitasGained }),
      armies: continuation.armies,
      // Everyone who commanded in the field has now served.
      family: recordService(romeResult.family, [
        romeArmy.commanderId ?? '',
        ...Object.values(battleState.attacker.wings).map(w => w.captainId ?? ''),
      ], s.year), staff: romeResult.staff, flags: romeResult.flags, pendingEvents: romeResult.pendingEvents,
      pendingSuccession: romeResult.pendingSuccession, cadetBranch: romeResult.cadetBranch, pendingEpilogue: romeResult.pendingEpilogue, honouredDead: romeResult.honouredDead,
      commands: s.commands.map(c => (c.id === romeResult.command?.id ? romeResult.command : c)),
      bills: triumphBills,
      pendingEngagements: s.pendingEngagements.filter(e => e.id !== ctx.engagementId),
      log: [...s.log, ...[...romeResult.ledgerNotes, ...continuation.logEntries.map(e => e.text), ...triumphNotes, ...(award ? [award.report] : [])].map(text => mkLog(label, text, 'neutral'))],
      wars,
    });
  },

  // ── Military Actions (Chunk M) ───────────────────────────────────────────────

  raiseLevy: (characterId, musterProvinceId) => {
    const s = get();
    if (musterProvinceId === 'latium') return;

    const character = s.family.find(c => c.id === characterId);
    if (!character) return;

    // senateAuthorised = character currently holds a formal office.
    const senateAuthorised = character.officeId != null;
    const cost = calcLevyCost(60, s.crisisLevel, senateAuthorised);
    if (s.denarii < cost) return;

    const newTroop: TroopUnit = {
      id:                `troop-${Date.now()}`,
      type:              'raised',
      strength:          4,
      campaignsSurvived: 0,
      yearsInactive:     0,
      // Military Overhaul M8: was inline 50 pre-M8 — now the balance
      // registry's constant, per the lifecycle spec's "new levies 40".
      bondToCommander:   BALANCE.battle.lifecycle.newLevyLoyalty,
      musterProvinceId,
    };

    const updatedFamily = s.family.map(c =>
      c.id === characterId
        ? { ...c, raisedLegions: [...c.raisedLegions, newTroop] }
        : c
    );

    // Initialise Senate response tracking for the first unsanctioned levy.
    // Condition: character holds no formalImperium AND had no prior raised legions.
    const isFirstUnsanctionedLevy = !character.formalImperium && character.raisedLegions.length === 0 && !senateAuthorised;
    const senateResponse: SenateResponseState | null = isFirstUnsanctionedLevy
      ? {
          active:                    true,
          seasonDetected:            s.turnNumber,
          phase:                     null,
          musterProvinceId,
          consularArmyStrength:      calcConsularArmyStrength(s.crisisLevel, character.militaryImperium),
          debateSuppressed:          false,
          consularArmyArrivesOnTurn: calcConsularArmyArrivalTurn(s.turnNumber, musterProvinceId),
        }
      : s.senateResponse;

    const label = turnLabel(s);
    set({
      denarii:        s.denarii - cost,
      family:         updatedFamily,
      senateResponse,
      log: [...s.log, mkLog(label, `${character.name} raises a legion in ${musterProvinceId}. (−${cost} ${MONEY.title})`, 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: cost }),
    });
  },

  musterVeterans: (characterId) => {
    const s = get();
    const character = s.family.find(c => c.id === characterId);
    if (!character || character.veterans.length === 0) return;

    // Always unsanctioned cost basis (personal troops called back to service)
    const cost = calcLevyCost(30, s.crisisLevel, false);
    if (s.denarii < cost) return;

    const updatedFamily = s.family.map(c =>
      c.id === characterId
        ? { ...c, veterans: c.veterans.map(v => ({ ...v, yearsInactive: 0 })) }
        : c
    );

    const label = turnLabel(s);
    set({
      denarii: s.denarii - cost,
      family:  updatedFamily,
      log: [...s.log, mkLog(label, `${character.name} musters veterans back to service. (−${cost} ${MONEY.title})`, 'neutral')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: cost }),
    });
  },

  disbandTroops: (characterId, troopIds) => {
    set(s => ({
      family: s.family.map(c =>
        c.id === characterId
          ? {
              ...c,
              raisedLegions: c.raisedLegions.filter(t => !troopIds.includes(t.id)),
              // Military Overhaul M8: veterans (incl. captured elephants,
              // which only ever land in this array) are now disbandable
              // too — the "retain vs disband" tension the plan calls for
              // has to apply to a unit's whole lifecycle, not just its
              // first (raisedLegions) posting.
              veterans: c.veterans.filter(t => !troopIds.includes(t.id)),
            }
          : c
      ),
    }));
  },

  // ── Military Overhaul M8 — Donative ───────────────────────────────────────
  // Army-scope (a character's FULL raisedLegions + veterans, regardless of
  // which province each unit is stationed in): +15 loyalty to every unit,
  // once per year via the existing generic `<key>-cooldown` numeric-flags
  // decay pass (turnSequencer.ts's "Decrement all numeric cooldown flags"
  // step — see musterEngine.ts's baseline note 4 for the precedent).
  payDonative: (characterId) => {
    const s = get();
    const character = s.family.find(c => c.id === characterId);
    if (!character) return;
    const cooldownKey = `donative-cooldown-${characterId}`;
    if (s.flags[cooldownKey]) return;

    const troops = [...character.raisedLegions, ...character.veterans];
    if (troops.length === 0) return;

    const lc = BALANCE.battle.lifecycle;
    const cost = lc.donativeDenariiPerCohort * troops.length;
    if (s.denarii < cost) return;

    const grant = (t: TroopUnit): TroopUnit => ({
      ...t, bondToCommander: Math.min(100, t.bondToCommander + lc.donativeLoyaltyGain),
    });
    const updatedFamily = s.family.map(c =>
      c.id === characterId
        ? { ...c, raisedLegions: c.raisedLegions.map(grant), veterans: c.veterans.map(grant) }
        : c
    );

    const label = turnLabel(s);
    set({
      denarii: s.denarii - cost,
      family: updatedFamily,
      flags: { ...s.flags, [cooldownKey]: lc.donativeCooldownSeasons },
      log: [...s.log, mkLog(label, `${character.name} pays a donative to the army. (+${lc.donativeLoyaltyGain} loyalty, −${cost} ${MONEY.title})`, 'good')],
      ...bumpActions(s),
      ...bumpSpend(s, { denarii: cost }),
    });
  },

  // ── Military Overhaul M4 — battle bridge ──────────────────────────────────

  resolveBattleOutcome: (battleState, romeSide, outcome, ctx) => {
    const s = get();
    const { state: nextState, ledgerNotes } = applyBattleOutcome(
      s, battleState, romeSide, outcome, ctx, battleAftermathRng(battleState.seed),
    );
    const label = turnLabel(s);
    const logType: LogEntry['type'] =
      outcome.victor === 'withdrawal' ? 'neutral' : outcome.victor === romeSide ? 'good' : 'bad';
    set({
      ...nextState,
      log: [...nextState.log, ...ledgerNotes.map(note => mkLog(label, note, logType))],
    });
  },

  payRansom: (characterId) => {
    const s = get();
    const character = findOfficer(s, characterId);
    if (!character?.captivity || character.captivity.status !== 'awaiting_ransom') return;
    if (s.denarii < character.captivity.demandDenarii) return;

    const result = ransom(s, characterId, 'pay', 0);
    const label = turnLabel(s);
    set({
      ...result.people,
      denarii: s.denarii + result.denariiDelta,
      log: [...s.log, mkLog(label, result.logMessage, 'neutral')],
    });
  },

  negotiateRansom: (characterId) => {
    const s = get();
    const character = findOfficer(s, characterId);
    if (!character?.captivity || character.captivity.status !== 'awaiting_ransom') return;
    if (s.fides < BALANCE.war.ransom.negotiateFidesCost) return;

    const player = s.family.find(c => c.isPlayer);
    const result = ransom(s, characterId, 'negotiate', effectiveSkill(player, 'intrigus'));
    if (s.denarii + result.denariiDelta < 0) return; // can't afford even the (possibly halved) ransom

    const label = turnLabel(s);
    set({
      ...result.people,
      denarii: s.denarii + result.denariiDelta,
      fides: s.fides + result.fidesDelta,
      log: [...s.log, mkLog(label, result.logMessage, 'neutral')],
    });
  },

  refuseRansom: (characterId) => {
    const s = get();
    const character = findOfficer(s, characterId);
    if (!character?.captivity || character.captivity.status !== 'awaiting_ransom') return;

    const result = ransom(s, characterId, 'refuse', 0);
    const label = turnLabel(s);
    set({
      ...result.people,
      lifetimeDignitas: Math.max(0, s.lifetimeDignitas + result.lifetimeDignitasDelta),
      log: [...s.log, mkLog(label, result.logMessage, 'bad')],
    });
  },

  // ── Military Overhaul M5 — battle session ─────────────────────────────────

  startSandboxBattle: () => {
    const s = get();
    const player = s.family.find(c => c.isPlayer);
    if (!player) return;

    // Debug/sandbox only — synthesize a small starting force if the player
    // has none, so the M4 write-back has real strategic records to exercise
    // end-to-end. M11 replaces this with a full army builder.
    let attackerCharacter = player;
    // Defensive optional-chaining: older saves/characters may predate these
    // fields (see startingFamily.ts's fix in this same chunk).
    if ((player.raisedLegions?.length ?? 0) === 0 && (player.veterans?.length ?? 0) === 0) {
      const classes: UnitClass[] = ['legionary', 'legionary', 'legionary', 'spear_foot', 'spear_foot', 'cavalry_light'];
      const synthTroops: TroopUnit[] = classes.map((unitClass, i) => ({
        id: `sandbox-troop-${Date.now()}-${i}`,
        type: 'raised',
        strength: 8,
        campaignsSurvived: 0,
        yearsInactive: 0,
        bondToCommander: 55,
        musterProvinceId: s.cities[0]?.id ?? 'sicilia',
        unitClass,
        veterancy: 'trained',
      }));
      attackerCharacter = { ...player, raisedLegions: synthTroops };
      set({ family: s.family.map(c => (c.id === player.id ? attackerCharacter : c)) });
    }

    const attackerUnits = musterArmy(attackerCharacter);
    const captains = battleCaptains(s, player.id);
    const attackerRoster: Record<string, number> = { [player.id]: effectiveSkill(player, 'martial') };
    for (const c of captains) attackerRoster[c.characterId] = c.martial;

    const terrain = BALANCE.battle.terrains.open_plain;
    const sandboxRng = actionRng('sandbox');
    const seed = Math.floor(sandboxRng() * 1e9);
    // M7 — hand-drawing/AI-deployment use their own RNG instances (offset
    // from the battle seed) so they don't overlap the battle's own internal
    // round-by-round RNG stream (battleEngine.makeContinuedRng reconstructs
    // makeSeededRng(seed) fresh and fast-forwards rngCallsConsumed draws).
    const attackerHand = drawStratagemHand(effectiveSkill(player, 'martial'), attackerUnits, terrain, makeSeededRng(seed ^ 0x51ed270b));
    const defenderArmy = buildSandboxDefenderArmy();
    const generalProfile = ENEMY_GENERAL_LIST[Math.floor(sandboxRng() * ENEMY_GENERAL_LIST.length)];
    const defenderHand = drawStratagemHand(generalProfile.martial, defenderArmy, terrain, makeSeededRng(seed ^ 0x2545f491));
    const aiDeployment = chooseDeployment(generalProfile, defenderArmy, terrain, defenderHand, makeSeededRng(seed ^ 0x9e3779b9));

    const attackerInput: DeploySideInput = {
      label: attackerCharacter.name,
      deployment: buildDefaultDeployment(attackerUnits),
      commanderId: player.id,
      roster: { martialById: attackerRoster },
      stratagemHand: attackerHand,
    };
    const defenderInput: DeploySideInput = {
      label: `Carthage (${generalProfile.name} ${generalProfile.epithet})`,
      deployment: aiDeployment.deployment,
      commanderId: aiDeployment.commanderId,
      roster: aiDeployment.roster,
      generalProfileId: generalProfile.id,
      stratagemHand: defenderHand,
    };

    const bridgeCtx: BattleBridgeContext = {
      troopOwnerCharacterId: attackerCharacter.id,
      legateRoster: {},
      // Military Overhaul M8 — drives the post-battle captured-elephant
      // roll; computed from the enemy's DEPLOYED army (survival by
      // battle's end is irrelevant, see musterEngine.ts's comment).
      enemyFieldedElephants: defenderArmy.some(u => u.unitClass === 'elephant'),
      turnNumber: s.turnNumber,
    };

    set({
      activeBattleSetup: {
        attackerInput, defenderInput,
        terrain,
        seed,
        bridgeCtx,
      },
    });
  },

  startCustomSandboxBattle: (attackerUnits, attackerGeneralProfileId, defenderUnits, defenderGeneralProfileId, terrainId, seed) => {
    const s = get();
    const attackerProfile = ENEMY_GENERALS[attackerGeneralProfileId] ?? ENEMY_GENERAL_LIST[0];
    const defenderProfile = ENEMY_GENERALS[defenderGeneralProfileId] ?? ENEMY_GENERAL_LIST[0];
    const terrain = BALANCE.battle.terrains[terrainId] ?? BALANCE.battle.terrains.open_plain;
    const battleSeed = seed ?? Math.floor(actionRng('customSandbox')() * 1e9);

    // Same RNG-offset convention as startSandboxBattle — see its comment.
    const attackerHand = drawStratagemHand(attackerProfile.martial, attackerUnits, terrain, makeSeededRng(battleSeed ^ 0x51ed270b));
    const defenderHand = drawStratagemHand(defenderProfile.martial, defenderUnits, terrain, makeSeededRng(battleSeed ^ 0x2545f491));
    const attackerDeployed = chooseDeployment(attackerProfile, attackerUnits, terrain, attackerHand, makeSeededRng(battleSeed ^ 0x6a09e667));
    const defenderDeployed = chooseDeployment(defenderProfile, defenderUnits, terrain, defenderHand, makeSeededRng(battleSeed ^ 0x9e3779b9));

    const attackerInput: DeploySideInput = {
      label: `${attackerProfile.name} ${attackerProfile.epithet}`,
      deployment: attackerDeployed.deployment,
      commanderId: attackerDeployed.commanderId,
      roster: attackerDeployed.roster,
      generalProfileId: attackerProfile.id,
      stratagemHand: attackerHand,
    };
    const defenderInput: DeploySideInput = {
      label: `${defenderProfile.name} ${defenderProfile.epithet}`,
      deployment: defenderDeployed.deployment,
      commanderId: defenderDeployed.commanderId,
      roster: defenderDeployed.roster,
      generalProfileId: defenderProfile.id,
      stratagemHand: defenderHand,
    };

    // Decoupled from the real family/strategic layer (see this action's
    // type-doc comment) — troopOwnerCharacterId is a sentinel no real
    // Character will ever match, so applyBattleOutcome's write-back is a
    // safe no-op (musterEngine.ts's family.map/find calls all degrade to
    // "no character found" branches) while the battle still plays out
    // through the exact same DeploymentBoard/BattleScreen/returnFromBattle
    // pipeline as every other sandbox entry point.
    const bridgeCtx: BattleBridgeContext = {
      troopOwnerCharacterId: 'sandbox-custom-no-owner',
      legateRoster: {},
      enemyFieldedElephants: defenderUnits.some(u => u.unitClass === 'elephant'),
      turnNumber: s.turnNumber,
    };

    set({
      activeBattleSetup: {
        attackerInput, defenderInput,
        terrain,
        seed: battleSeed,
        bridgeCtx,
      },
    });
  },

  commitDeployment: (attackerDeployment, defenderDeployment) => {
    const s = get();
    if (!s.activeBattleSetup) return;
    const { attackerInput, defenderInput, terrain, seed, bridgeCtx } = s.activeBattleSetup;
    try {
      const battleState = initBattle(
        { ...attackerInput, deployment: attackerDeployment },
        { ...defenderInput, deployment: defenderDeployment },
        terrain, seed,
      );
      // The wings count once the battle is joined, not while he is only placed.
      const family = Object.values(attackerDeployment.lanes).reduce(
        (house, { captainId }) =>
          actedFor(house, captainId, 'command', s.turnNumber, BALANCE.loyalty.wingShare),
        s.family,
      );
      // A lieutenant on a wing feels it as a relative does.
      const captains = Object.values(attackerDeployment.lanes).map(lane => lane.captainId);
      const staff = s.staff.map(x => (captains.includes(x.id)
        ? feelsAbout(x, 'command', s.turnNumber, BALANCE.loyalty.wingShare)
        : x));
      set({ family, staff, activeBattle: battleState, activeBattleSetup: null, activeBattleBridgeCtx: bridgeCtx });
    } catch (e) {
      const label = turnLabel(s);
      set({ log: [...s.log, mkLog(label, `Invalid deployment: ${(e as Error).message}`, 'bad')] });
    }
  },

  cancelDeployment: () => set({ activeBattleSetup: null }),

  submitBattleOrders: (ordersAttacker, ordersDefender) => {
    const s = get();
    if (!s.activeBattle) return;
    try {
      set({ activeBattle: submitOrders(s.activeBattle, ordersAttacker, ordersDefender) });
    } catch (e) {
      console.warn('[M5] submitBattleOrders failed:', e);
    }
  },

  submitBattleBreakDecision: (laneId, decision, targetLane) => {
    const s = get();
    if (!s.activeBattle) return;
    try {
      set({ activeBattle: submitBreakDecision(s.activeBattle, laneId, decision, targetLane) });
    } catch (e) {
      console.warn('[M5] submitBattleBreakDecision failed:', e);
    }
  },

  returnFromBattle: () => {
    const s = get();
    const battle = s.activeBattle;
    if (battle?.phase === 'resolved' && battle.outcome && s.activeBattleBridgeCtx) {
      // Campaign Map plan, Chunk C8 — a CampaignBattleBridgeContext is
      // distinguished structurally (its own `engagementId` field, which
      // BattleBridgeContext never has) rather than a nominal tag.
      if ('engagementId' in s.activeBattleBridgeCtx) {
        get().resolveCampaignBattleOutcome(battle, battle.outcome, s.activeBattleBridgeCtx);
      } else {
        get().resolveBattleOutcome(battle, 'attacker', battle.outcome, s.activeBattleBridgeCtx);
      }
    }
    set({ activeBattle: null, activeBattleSetup: null, activeBattleBridgeCtx: null });
  },

  // ── Military Overhaul M9 — war score & set-piece scheduling ──────────────

  startWar: (enemyId, scale, provinceId = null) => {
    const s = get();
    if (s.wars.some(w => w.active && w.enemyId === enemyId && w.scale === scale)) return;
    const newWar: WarState = {
      id: `war-${enemyId}-${Date.now()}`,
      active: true,
      enemyId,
      scale,
      provinceId: provinceId ?? null,
      warScore: 0,
      startedTurn: s.turnNumber,
      weariness: 0,
      enemyWeariness: 0,
      momentum: 0,
      treaty: null,
      // P3-A
      phase: phaseForYear(s.year, 0),
      ignitedYear: s.year,
      endedYear: null,
      terminalOutcome: null,
      // P3-B
      peaceOffered: false,
      lastFundingOfferTurn: s.turnNumber - BALANCE.war.funding.recurTurns,
    };
    const label = turnLabel(s);
    set({
      wars: [...s.wars, newWar],
      log: [...s.log, mkLog(label, `Rome declares war on ${enemyId}.`, 'bad')],
    });
  },

  endWar: (warId) => {
    set(s => ({
      wars: s.wars.map(w => (w.id === warId ? { ...w, active: false, phase: 'ended' as const, endedYear: s.year } : w)),
    }));
  },

  // ── Military Overhaul M10 — peace: negotiation & Senate ratification ─────

  acceptAiTreatyOffer: (warId) => {
    const s = get();
    const war = s.wars.find(w => w.id === warId);
    if (!war || war.treaty?.stage !== 'ai_offer' || war.treaty.ratified !== null) return;

    const winner: TreatySide = war.warScore >= 0 ? 'rome' : 'enemy';
    const effectPatch = applyTreatyEffects(war.treaty.termIds, s, winner, actionRng(`treaty:${war.enemyId}`));
    const label = turnLabel(s);
    set({
      ...effectPatch,
      wars: s.wars.map(w => (w.id === warId
        ? { ...w, active: false, treaty: { ...w.treaty!, ratified: true, resolvedTurn: s.turnNumber } }
        : w)),
      log: [...s.log, mkLog(label, `Rome accepts terms from ${war.enemyId}. The war is over.`, 'good')],
    });
  },

  refuseAiTreatyOffer: (warId) => {
    const s = get();
    const war = s.wars.find(w => w.id === warId);
    if (!war || war.treaty?.stage !== 'ai_offer' || war.treaty.ratified !== null) return;

    const label = turnLabel(s);
    set({
      wars: s.wars.map(w => (w.id === warId ? { ...w, treaty: null } : w)),
      lifetimeDignitas: s.lifetimeDignitas + BALANCE.war.treaty.refuseAiOfferLifetimeDignitasPenalty,
      log: [...s.log, mkLog(label, `Rome refuses terms from ${war.enemyId}. The war continues.`, 'neutral')],
    });
  },

  tableTreaty: (warId, termIds) => {
    const s = get();
    if (!familyHolds(s.family, 'consul')) return;
    const war = s.wars.find(w => w.id === warId);
    if (!war || war.treaty) return;
    if (getDesperationTier(war.warScore) === 'none') return;

    const winner: TreatySide = war.warScore >= 0 ? 'rome' : 'enemy';
    const bill = buildTreatyBill(war, termIds, s, winner);
    if (failedThisYear(s, bill.name)) return;
    const label = turnLabel(s);
    set({
      bills: [...s.bills, bill],
      wars: s.wars.map(w => (w.id === warId
        ? {
            ...w,
            treaty: {
              id: bill.id,
              proposedTurn: s.turnNumber,
              resolvedTurn: null,
              termIds,
              ratified: null,
              initiator: 'rome',
              stage: 'senate_vote',
            },
          }
        : w)),
      log: [...s.log, mkLog(label, `A treaty with ${war.enemyId} is tabled before the Senate.`, 'neutral')],
    });
  },

  updateLocalSupportForPlayer: (provinceId, delta) => {
    set(s => ({
      cities: s.cities.map(p =>
        p.id === provinceId
          ? { ...p, localSupport: Math.min(100, Math.max(0, p.localSupport + delta)) }
          : p
      ),
    }));
  },

  startCampaign: (provinceId, type, volunteerId) => {
    const s = get();
    const city = s.cities.find(p => p.id === provinceId);
    if (!city || city.activeCampaign) return null;

    // Commander: player family member who is currently governor, otherwise NPC (null)
    const governorCharId = city.playerGovernor?.characterId ?? null;
    const commanderCharacterId = (governorCharId && s.family.some(c => c.id === governorCharId))
      ? governorCharId
      : null;

    const refused = refusalFrom(s, commanderCharacterId, { kind: 'command' })
      ?? (volunteerId ? refusalFrom(s, volunteerId, { kind: 'service' }) : null);
    if (refused) return refused;

    const action: OmenAction = { kind: 'campaign', provinceId, type, volunteerId };
    const goers = campaignGoers(s, provinceId, volunteerId);
    // Only a campaign that takes someone of the house out is theirs to set out on.
    if (goers.commander || goers.volunteer) {
      if (omenHeeded(s, omenKey(action))) return 'An ill omen has put this campaign off until next season.';
      if (omenInterrupts(action)) return null;
    }
    beginCampaign(provinceId, type, volunteerId);
    return null;
  },

  commitCampaignSeason: (provinceId, allocation) => {
    const s = get();
    const city = s.cities.find(p => p.id === provinceId);
    const campaign = city?.activeCampaign;
    if (!city || !houseCampaignOpen(campaign) || campaign.committedTurn === s.turnNumber) return;
    const cost = campaignSeasonCost(allocation);
    if (s.denarii < cost.denarii || s.fides < cost.fides) return;

    const commander = s.family.find(c => c.id === campaign.commanderCharacterId);
    const troops = commander
      ? [...commander.raisedLegions, ...commander.veterans].filter(t => t.musterProvinceId === provinceId)
      : [];
    const result = resolveCampaignSeason(allocation, effectiveSkill(commander, 'martial'), troops,
      city.localSupport, actionRng(`campaign:commit:${provinceId}`));

    const progress = Math.min(100, campaign.campaignProgress + result.progressDelta);
    const enemyStrength = Math.min(100, Math.max(0, campaign.enemyStrength + result.enemyDelta));
    const cities = s.cities.map(p => p.id !== provinceId ? p : {
      ...p,
      activeCampaign: { ...campaign, campaignProgress: progress, enemyStrength, committedTurn: s.turnNumber },
    });
    const ended = progress >= 100
      ? concludeCampaign({ ...s, cities }, provinceId, victoryGrade(enemyStrength))
      : null;

    const label = turnLabel(s);
    set({
      cities,
      ...ended?.patch,
      denarii: s.denarii - cost.denarii,
      fides: s.fides - cost.fides,
      log: [
        ...s.log,
        mkLog(label, `Campaign in ${provinceId.replace(/_/g, ' ')}: ${result.logMsg}.`, 'neutral'),
        ...(ended ? [mkLog(label, ended.logMsg, 'good')] : []),
      ],
      ...bumpActions(s),
      ...bumpSpend(s, cost),
    });
  },

  volunteerOfficer: (provinceId, characterId) => {
    const s = get();
    const city = s.cities.find(p => p.id === provinceId);
    if (!city?.activeCampaign) return null;
    const character = s.family.find(c => c.id === characterId);
    if (!character || characterId === city.activeCampaign.commanderCharacterId) return null;

    // Naming the same man again is not a new duty.
    const renamed = city.officerVolunteer?.characterId === characterId;
    const refused = renamed ? null : refusalFrom(s, characterId, { kind: 'service' });
    if (refused) return refused;
    // Nor does he get out by joining what he was held back from setting out on.
    if (omenHeeded(s, `setout:${provinceId}`)) return 'An ill omen has put off setting out there until next season.';

    const volunteer: OfficerVolunteerState = {
      campaignId:        city.activeCampaign.id,
      provinceId,
      characterId,
      characterName:     character.name,
      decisionsResolved: 0,
      successCount:      0,
      decisions:         [],
      resolved:          false,
    };

    const label = turnLabel(s);
    set({
      cities: s.cities.map(p =>
        p.id === provinceId ? { ...p, officerVolunteer: volunteer } : p
      ),
      family: renamed
        ? s.family
        : actedFor(recordService(s.family, [characterId], s.year), characterId, 'service', s.turnNumber),
      log: [...s.log, mkLog(
        label,
        `${character.name} volunteers as officer in ${provinceId.replace(/_/g, ' ')}.`,
        'neutral',
      )],
      ...bumpActions(s),
    });
    return null;
  },

  resolveOfficerDecision: (provinceId, decisionIndex, tookRisk) => {
    const s = get();
    const city = s.cities.find(p => p.id === provinceId);
    const volunteer = city?.officerVolunteer;
    if (!volunteer || volunteer.resolved || volunteer.decisionsResolved !== decisionIndex) return;

    const character = s.family.find(c => c.id === volunteer.characterId);
    const martial = effectiveSkill(character, 'martial');

    // Safe:  50% base + 4% per martial point → martial 10 = 90%
    // Risk:  35% base + 6% per martial point → martial 10 = 95%, but lower floor
    const successChance = tookRisk
      ? 0.35 + martial * 0.06
      : 0.50 + martial * 0.04;
    const success = actionRng(`officer:${provinceId}`)() < successChance;

    const newDecisionsResolved = volunteer.decisionsResolved + 1;
    const newSuccessCount = volunteer.successCount + (success ? 1 : 0);
    const resolved = newDecisionsResolved >= 3;

    const updatedVolunteer: OfficerVolunteerState = {
      ...volunteer,
      decisionsResolved: newDecisionsResolved,
      successCount:      newSuccessCount,
      decisions:         [...volunteer.decisions, { decisionId: `decision-${decisionIndex}`, tookRisk, success }],
      resolved,
    };

    // On the house's own campaign a success is progress made at once.
    const campaign = city?.activeCampaign;
    const progress = success && houseCampaignOpen(campaign)
      ? Math.min(100, campaign.campaignProgress + BALANCE.warRoom.officerProgressPerSuccess)
      : null;

    const cities = s.cities.map(p => p.id !== provinceId ? p : {
      ...p,
      officerVolunteer: updatedVolunteer,
      activeCampaign: progress === null ? p.activeCampaign : { ...p.activeCampaign!, campaignProgress: progress },
    });
    const ended = progress !== null && progress >= 100
      ? concludeCampaign({ ...s, cities }, provinceId, victoryGrade(campaign!.enemyStrength))
      : null;

    const label = turnLabel(s);
    set({
      cities,
      ...ended?.patch,
      log: [
        ...s.log,
        mkLog(
          label,
          `${volunteer.characterName} — officer decision ${newDecisionsResolved}/3: ${success ? 'success' : 'failed'}.`,
          success ? 'good' : 'bad',
        ),
        ...(ended ? [mkLog(label, ended.logMsg, 'good')] : []),
      ],
      ...bumpActions(s),
    });
  },

  // ── Canvassing ─────────────────────────────────────────────────────────────

  speakForCampaign: (race, target) =>
    runCampaignMove(race, s => speak(s, race, target, lazyActionRng(`campaign:speak:${race}:${target}`))),
  callCampaignFavour: (race, leaderId) => runCampaignMove(race, s => callFavour(s, race, leaderId)),
  bribeBlock: (race, blockId) =>
    runCampaignMove(race, s => bribe(s, race, blockId, lazyActionRng(`campaign:bribe:${race}:${blockId}`))),
  nameOmen: (race) => runCampaignMove(race, s => nameOmen(s, race)),

  setQuestionSide: (billId, side) => {
    const s = get();
    const bill = s.bills.find(b => b.id === billId);
    if (!bill || !assemblyOf(bill) || sideFixed(s, billId) || questionClosed(s, bill)) return;
    set({
      bills: s.bills.map(b => (b.id === billId ? { ...b, playerSide: side } : b)),
      senateActed: true,
    });
  },

  vetoBill: (billId) => {
    const s = get();
    const bill = s.bills.find(b => b.id === billId);
    if (!bill || !playerIsTribune(s)) return;
    set({
      // Those for the measure resent the veto; those against are grateful.
      ...applyVetoRegard(vetoQuestion(s, bill), bill),
      bills: s.bills.filter(b => b.id !== billId),
      // A card asking about the struck question goes with it.
      pendingEvents: billId.startsWith(MAMERTINE_QUESTION_ID)
        ? s.pendingEvents.filter(e => e.defId !== 'evt-messana-appeal')
        : s.pendingEvents,
      log: [...s.log, mkLog(turnLabel(s), `Your veto strikes out ${bill.name}. It may be raised again next year.`, 'neutral')],
      ...bumpActions(s),
    });
  },
  };
});
