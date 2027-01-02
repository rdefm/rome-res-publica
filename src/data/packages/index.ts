// Every event package the game ships. A new .json file in this folder must be
// listed here (the content lint fails otherwise).

import type { EventPackage } from '../../models/eventPackage';
import tenantsSeedCorn from './tenants-seed-corn.json';
import borrowedSilver from './borrowed-silver.json';
import petitionerPotter from './petitioner-potter.json';
import veteransBoundary from './veterans-boundary.json';
import manumission from './manumission.json';
import veteransDebt from './veterans-debt.json';
import clanLeaderShort from './clan-leader-short.json';
import secretDemandLeverage from './secret-demand-leverage.json';
import secretDemandExtortion from './secret-demand-extortion.json';
import messanaAppeal from './messana-appeal.json';
import warNavalGamble from './war-naval-gamble.json';
import warGrainConvoyRaid from './war-grain-convoy-raid.json';
import warLegateOverreach from './war-legate-overreach.json';
import warWearinessMurmur from './war-weariness-murmur.json';
import warCarthaginianFeeler from './war-carthaginian-feeler.json';
import warTreatyRatified from './war-treaty-ratified.json';
import warDictatedTerms from './war-dictated-terms.json';
import warOutcomeVictory from './war-outcome-victory.json';
import warOutcomeExhaustion from './war-outcome-exhaustion.json';
import warOutcomeHumbled from './war-outcome-humbled.json';
import mamertineCarried from './mamertine-carried.json';
import staffAccounts from './staff-accounts.json';
import staffLeak from './staff-leak.json';
import staffTutor from './staff-tutor.json';
import staffBodyguard from './staff-bodyguard.json';
import staffAdviser from './staff-adviser.json';
import legacyTrait from './legacy-trait.json';
import omenRemembered from './omen-remembered.json';
import mamertineRejected from './mamertine-rejected.json';
import cadetVisit from './cadet-visit.json';
import cadetSuccession from './cadet-succession.json';
import compromiseVotes from './compromise-votes.json';
import compromiseFunds from './compromise-funds.json';
import compromiseProvince from './compromise-province.json';
import successionInheritance from './succession-inheritance.json';
import successionDeath from './succession-death.json';
import familyDeathNatural from './family-death-natural.json';
import strainIllness from './strain-illness.json';
import successionNoHeir from './succession-no-heir.json';
import successionFuneral from './succession-funeral.json';
import successionHeir from './succession-heir.json';
import successionRegencyEnds from './succession-regency-ends.json';
import claudiusPrice from './claudius-price.json';
import grainRiot from './grain-riot.json';
import creditorsDemand from './creditors-demand.json';
import npcConsulOpposes from './npc-consul-opposes.json';
import tribuneVetoRetaliation from './tribune-veto-retaliation.json';
import patronTierUp from './patron-tier-up.json';
import leaderDeath from './leader-death.json';
import munificenceGrandAct from './munificence-grand-act.json';
import woundedNotice from './wounded-notice.json';
import battleDeathNotice from './battle-death-notice.json';
import ransomDemandNotice from './ransom-demand-notice.json';
import capturedElephantNotice from './captured-elephant-notice.json';
import warThresholdNotice from './war-threshold-notice.json';
import dictatorNamed from './dictator-named.json';
import commandLapsed from './command-lapsed.json';
import commandLapsedDeath from './command-lapsed-death.json';
import electionContested from './election-contested.json';
import sacrosanctityDeclared from './sacrosanctity-declared.json';
import conspiracyAgainstDictator from './conspiracy-against-dictator.json';
import assassinationAttempt from './assassination-attempt.json';
import borrowedNameFollowup from './borrowed-name-followup.json';
import legionDesertersReported from './legion-deserters-reported.json';
import legionDesertersCovered from './legion-deserters-covered.json';
import rivalsAgentTurned from './rivals-agent-turned.json';
import rivalsAgentFailed from './rivals-agent-failed.json';
import rivalsAgentIgnored from './rivals-agent-ignored.json';
import gracchanMoment from './gracchan-moment.json';
import senateCannotAct from './senate-cannot-act.json';
import republicTrembles from './republic-trembles.json';
import corruptQuartermaster from './corrupt-quartermaster.json';
import infrastructurePetition from './infrastructure-petition.json';
import banditRaids from './bandit-raids.json';
import wealthyLocalFeast from './wealthy-local-feast.json';
import grainSurplus from './grain-surplus.json';
import soldiersUnrest from './soldiers-unrest.json';
import rivalEnvoyArrives from './rival-envoy-arrives.json';
import localFestival from './local-festival.json';

import clientMuscleOffer from './client-muscle-offer.json';
import clientSupportOffer from './client-support-offer.json';
import clientVotesOffer from './client-votes-offer.json';
import springLustration from './spring-lustration.json';
import springPlanting from './spring-planting.json';
import springCensusRumor from './spring-census-rumor.json';
import springCensusScrutiny from './spring-census-scrutiny.json';
import yrParilia from './yr-parilia.json';
import yrTiberFlood from './yr-tiber-flood.json';
import summerCampaignFever from './summer-campaign-fever.json';
import summerHeatPlague from './summer-heat-plague.json';
import summerRoadEmbassy from './summer-road-embassy.json';
import yrSummerOpportunity from './yr-summer-opportunity.json';
import yrConsualia from './yr-consualia.json';
import yrSummerStreetPerformers from './yr-summer-street-performers.json';
import autumnHarvest from './autumn-harvest.json';
import autumnVintage from './autumn-vintage.json';
import yrLudiRomani from './yr-ludi-romani.json';
import yrAutumnMagistrateAudit from './yr-autumn-magistrate-audit.json';
import winterSaturnalia from './winter-saturnalia.json';
import winterElectionEve from './winter-election-eve.json';
import yrWinterFireside from './yr-winter-fireside.json';
import domTutor from './dom-tutor.json';
import domFreedmanPetition from './dom-freedman-petition.json';
import domIllnessScare from './dom-illness-scare.json';
import domSiblingFriction from './dom-sibling-friction.json';
import domSiblingReconciliation from './dom-sibling-reconciliation.json';
import domMarriageFeeler from './dom-marriage-feeler.json';
import domOldFriend from './dom-old-friend.json';
import domStewardRequest from './dom-steward-request.json';
import domNeighborDispute from './dom-neighbor-dispute.json';
import domFamilyHeirloom from './dom-family-heirloom.json';
import winterFrozenTiber from './winter-frozen-tiber.json';
import criUnrestBreadQueue from './cri-unrest-bread-queue.json';
import criUnrestDemagogue from './cri-unrest-demagogue.json';
import criEconomyMoneylenderCollapse from './cri-economy-moneylender-collapse.json';
import criEconomyContractorsAbandon from './cri-economy-contractors-abandon.json';
import criConstitutionVetoStandoff from './cri-constitution-veto-standoff.json';
import criConstitutionExtralegalCommand from './cri-constitution-extralegal-command.json';
import criWarWidowsPetition from './cri-war-widows-petition.json';
import criWarRefugeeFamilies from './cri-war-refugee-families.json';
import criWarProfiteerPartnership from './cri-war-profiteer-partnership.json';
import romePlebsLowShopShutters from './rome-plebs-low-shop-shutters.json';
import romeTreasuryPropertyLevy from './rome-treasury-property-levy.json';
import romeStabilityHighComplacency from './rome-stability-high-complacency.json';
import offQuaestorAccountWhisper from './off-quaestor-account-whisper.json';
import offAedileMarketWeights from './off-aedile-market-weights.json';
import offPraetorImpossibleDocket from './off-praetor-impossible-docket.json';
import offTribuneDoorstepSupplicants from './off-tribune-doorstep-supplicants.json';
import offConsulLevyNoshows from './off-consul-levy-noshows.json';
import repSalutatioParasites from './rep-salutatio-parasites.json';
import repLowFidesSocialCreditor from './rep-low-fides-social-creditor.json';
import repNewManSponsorship from './rep-new-man-sponsorship.json';
import repNewManVindicated from './rep-new-man-vindicated.json';
import repNewManEmbarrassment from './rep-new-man-embarrassment.json';
import aftVindicationAfterglow from './aft-vindication-afterglow.json';
import aftProsecutionColdShoulder from './aft-prosecution-cold-shoulder.json';
import aftDefenseLostSeason from './aft-defense-lost-season.json';
import aftBurnCollateral from './aft-burn-collateral.json';
import aftBurnGossip from './aft-burn-gossip.json';
import genMeasuredAgainstOld from './gen-measured-against-old.json';
import genMaterfamiliasCounsel from './gen-materfamilias-counsel.json';
import genMaterfamiliasEcho from './gen-materfamilias-echo.json';
import genAncestorMasks from './gen-ancestor-masks.json';
import endVeteransEveryCorner from './end-veterans-every-corner.json';
import endSenateWithoutEnemy from './end-senate-without-enemy.json';
import endHotheadNewAdventures from './end-hothead-new-adventures.json';
import shpSibylOmen from './shp-sibyl-omen.json';
import shpSibylSenate from './shp-sibyl-senate.json';
import shpSibylResolution from './shp-sibyl-resolution.json';
import shpGrainShortage from './shp-grain-shortage.json';
import shpGrainSyndicate from './shp-grain-syndicate.json';
import shpGrainReckoning from './shp-grain-reckoning.json';
import drinkTroublePater from './drink-trouble-pater.json';
import drinkLateNights from './drink-late-nights.json';
import drinkRivalCups from './drink-rival-cups.json';
import drinkTroubleKin from './drink-trouble-kin.json';
import drinkCureKin from './drink-cure-kin.json';
import drinkCurePater from './drink-cure-pater.json';
import drinkTroubleLeader from './drink-trouble-leader.json';
import loyScandal from './loy-scandal.json';
import loyLeak from './loy-leak.json';
import loyBreak from './loy-break.json';
import loyQuarrel from './loy-quarrel.json';
import loyPortion from './loy-portion.json';
import loyLevee from './loy-levee.json';
import loyMisgiving from './loy-misgiving.json';
import offerTutor from './offer-tutor.json';
import offerBodyguard from './offer-bodyguard.json';
import offerSteward from './offer-steward.json';
import offerAdviser from './offer-adviser.json';
import offerSpymaster from './offer-spymaster.json';

// JSON imports widen string unions, so the cast goes through unknown;
// __tests__/contentLint.test.ts validates every file against the schema.
export const EVENT_PACKAGES = [
  // The season draw's older events, in the order they were drawn in.
  clientMuscleOffer, clientSupportOffer, clientVotesOffer, springLustration, springPlanting,
  springCensusRumor, springCensusScrutiny, yrParilia, yrTiberFlood, summerCampaignFever,
  summerHeatPlague, summerRoadEmbassy, yrSummerOpportunity, yrConsualia, yrSummerStreetPerformers,
  autumnHarvest, autumnVintage, yrLudiRomani, yrAutumnMagistrateAudit, winterSaturnalia,
  winterElectionEve, yrWinterFireside, domTutor, domFreedmanPetition, domIllnessScare,
  domSiblingFriction, domSiblingReconciliation, domMarriageFeeler, domOldFriend, domStewardRequest,
  domNeighborDispute, domFamilyHeirloom, winterFrozenTiber, criUnrestBreadQueue, criUnrestDemagogue,
  criEconomyMoneylenderCollapse, criEconomyContractorsAbandon, criConstitutionVetoStandoff, criConstitutionExtralegalCommand, criWarWidowsPetition,
  criWarRefugeeFamilies, criWarProfiteerPartnership, romePlebsLowShopShutters, romeTreasuryPropertyLevy, romeStabilityHighComplacency,
  offQuaestorAccountWhisper, offAedileMarketWeights, offPraetorImpossibleDocket, offTribuneDoorstepSupplicants, offConsulLevyNoshows,
  repSalutatioParasites, repLowFidesSocialCreditor, repNewManSponsorship, repNewManVindicated, repNewManEmbarrassment,
  aftVindicationAfterglow, aftProsecutionColdShoulder, aftDefenseLostSeason, aftBurnCollateral, aftBurnGossip,
  genMeasuredAgainstOld, genMaterfamiliasCounsel, genMaterfamiliasEcho, genAncestorMasks, endVeteransEveryCorner,
  endSenateWithoutEnemy, endHotheadNewAdventures, shpSibylOmen, shpSibylSenate, shpSibylResolution,
  shpGrainShortage, shpGrainSyndicate, shpGrainReckoning,
  messanaAppeal, warNavalGamble, warGrainConvoyRaid, warLegateOverreach, warWearinessMurmur, warCarthaginianFeeler, warTreatyRatified, warDictatedTerms, warOutcomeVictory, warOutcomeExhaustion, warOutcomeHumbled, mamertineCarried, staffAccounts, staffLeak, staffTutor, staffBodyguard, staffAdviser, legacyTrait, omenRemembered, mamertineRejected, cadetVisit, cadetSuccession, compromiseVotes, compromiseFunds, compromiseProvince,
  tenantsSeedCorn, borrowedSilver, petitionerPotter, veteransBoundary, manumission, veteransDebt, clanLeaderShort, secretDemandLeverage, secretDemandExtortion,
  successionInheritance, successionDeath, familyDeathNatural, strainIllness, successionNoHeir, successionFuneral, successionHeir, successionRegencyEnds, claudiusPrice,
  grainRiot, creditorsDemand, npcConsulOpposes, tribuneVetoRetaliation, patronTierUp, leaderDeath,
  munificenceGrandAct, woundedNotice, battleDeathNotice, ransomDemandNotice, capturedElephantNotice, warThresholdNotice,
  dictatorNamed, commandLapsed, commandLapsedDeath, electionContested, sacrosanctityDeclared, conspiracyAgainstDictator,
  assassinationAttempt, borrowedNameFollowup, legionDesertersReported, legionDesertersCovered, rivalsAgentTurned,
  rivalsAgentFailed, rivalsAgentIgnored, gracchanMoment, senateCannotAct, republicTrembles,
  // City events, in the order they are drawn in.
  corruptQuartermaster, infrastructurePetition, banditRaids, wealthyLocalFeast, grainSurplus, soldiersUnrest, rivalEnvoyArrives, localFestival,
  drinkLateNights, drinkRivalCups, drinkTroubleKin, drinkCureKin, drinkCurePater, drinkTroubleLeader, drinkTroublePater,
  loyScandal, loyLeak, loyBreak, loyQuarrel, loyPortion, loyLevee, loyMisgiving,
  // Unusual people who offer to serve.
  offerTutor, offerBodyguard, offerSteward, offerAdviser, offerSpymaster,
] as unknown as EventPackage[];
