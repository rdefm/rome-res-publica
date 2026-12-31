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

// JSON imports widen string unions, so the cast goes through unknown;
// __tests__/contentLint.test.ts validates every file against the schema.
export const EVENT_PACKAGES = [
  messanaAppeal, warNavalGamble, warGrainConvoyRaid, warLegateOverreach, warWearinessMurmur, warCarthaginianFeeler, warTreatyRatified, warDictatedTerms, warOutcomeVictory, warOutcomeExhaustion, warOutcomeHumbled, mamertineCarried, mamertineRejected, cadetVisit, cadetSuccession, compromiseVotes, compromiseFunds, compromiseProvince,
  tenantsSeedCorn, borrowedSilver, petitionerPotter, veteransBoundary, manumission, veteransDebt, clanLeaderShort, secretDemandLeverage, secretDemandExtortion,
  successionInheritance, successionDeath, familyDeathNatural, strainIllness, successionNoHeir, successionFuneral, successionHeir, successionRegencyEnds, claudiusPrice,
] as unknown as EventPackage[];
