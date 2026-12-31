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

// JSON imports widen string unions, so the cast goes through unknown;
// __tests__/contentLint.test.ts validates every file against the schema.
export const EVENT_PACKAGES = [tenantsSeedCorn, borrowedSilver, petitionerPotter, veteransBoundary, manumission, veteransDebt, clanLeaderShort, secretDemandLeverage, secretDemandExtortion] as unknown as EventPackage[];
