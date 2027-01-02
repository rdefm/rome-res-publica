// The household roles that can be searched for. A new role is a new entry.

import type { CharacterSkills } from '../models/character';
import type { HouseholdRoleId } from '../models/staff';

export interface StaffRoleDef {
  id: HouseholdRoleId;
  name: string;
  icon: string;
  /** What the role does, on its empty place. */
  does: string;
  /** Above the search's cost. */
  intro: string;
  /** Under the name of whoever holds it; for a role that serves one person,
   *  while they serve nobody. */
  serves: string;
  /** Present when the role serves one relative at a time. */
  one?: {
    /** "Teaches" Lucius. */
    verb: string;
    /** To "teach". */
    infinitive: string;
  };
  /** Any number may be kept; the role has no place in the household. */
  many?: boolean;
  /** The skill they add to the one they serve. */
  adds?: keyof CharacterSkills;
  /** The skill the work turns on: a better candidate is better at this. */
  mainSkill: keyof CharacterSkills;
  /** The lowest and highest base skill a candidate can have. */
  skills: Record<keyof CharacterSkills, [number, number]>;
  names: string[];
  origins: string[];
}

/** A candidate of this origin has served with the legions. */
export const VETERAN_ORIGIN = 'A veteran of the legions';

export const STAFF_ROLES: StaffRoleDef[] = [
  {
    id: 'tutor',
    name: 'Tutor',
    icon: '📜',
    does: 'Makes one young relative’s lessons take more often and helps them grow.',
    intro: 'A learned freedman, or a Greek from southern Italy. Few houses in Rome keep such a person, and it is still a novelty.',
    serves: 'Teaches nobody',
    one: { verb: 'Teaches', infinitive: 'teach' },
    mainSkill: 'rhetoric',
    skills: { rhetoric: [5, 9], martial: [0, 2], intrigus: [1, 5] },
    names: ['Philon', 'Kleon', 'Herakleides', 'Apollonius', 'Zenon', 'Theodoros', 'Diodoros', 'Aristarchos', 'Hermias', 'Livius'],
    origins: ['A freedman', 'A Greek from Tarentum', 'A Greek from Rhegion', 'A Greek from Thurii'],
  },
  {
    id: 'bodyguard',
    name: 'Bodyguard',
    icon: '🛡️',
    does: 'Adds Martial to one relative and makes attacks on them less likely to succeed.',
    intro: 'A man who has used a blade, to walk beside one of your house and sleep across their door.',
    serves: 'Guards nobody',
    one: { verb: 'Guards', infinitive: 'guard' },
    adds: 'martial',
    mainSkill: 'martial',
    skills: { rhetoric: [0, 3], martial: [5, 9], intrigus: [1, 4] },
    names: ['Vettius', 'Afer', 'Baculus', 'Ursus', 'Buteo', 'Strabo', 'Naso', 'Pansa', 'Scaeva', 'Brutulus'],
    origins: ['A freedman', 'A veteran of the legions', 'A Samnite', 'A Campanian'],
  },
  {
    id: 'steward',
    name: 'Steward',
    icon: '🔑',
    does: 'Raises income from the house, its shops and investments.',
    intro: 'A man who can keep accounts, manage tenants and be trusted with the keys.',
    serves: 'Serves the house',
    mainSkill: 'intrigus',
    skills: { rhetoric: [2, 6], martial: [0, 3], intrigus: [4, 8] },
    names: ['Sosias', 'Dama', 'Nicias', 'Strato', 'Menander', 'Dion', 'Damon', 'Lysis', 'Eutychus', 'Philo'],
    origins: ['A freedman', 'A Greek from Tarentum', 'A Greek from Rhegion', 'A Greek from Thurii'],
  },
  {
    id: 'adviser',
    name: 'Adviser',
    icon: '🗣️',
    does: 'Adds Rhetoric to one relative, helps their political odds and reading of ambitions.',
    intro: 'A man who has heard many assemblies and carried words between cities, to stand at the shoulder of one of your house.',
    serves: 'Advises nobody',
    one: { verb: 'Advises', infinitive: 'advise' },
    adds: 'rhetoric',
    mainSkill: 'rhetoric',
    skills: { rhetoric: [5, 9], martial: [0, 2], intrigus: [3, 7] },
    names: ['Aufidius', 'Cossus', 'Volumnius', 'Numerius', 'Egnatius', 'Statius', 'Cineas', 'Timaeus', 'Lycon', 'Pacuvius'],
    origins: ['A freedman', 'An old envoy from Campania', 'A Greek from Tarentum', 'A Greek from Neapolis'],
  },
  {
    id: 'spymaster',
    name: 'Spymaster',
    icon: '👁️',
    does: 'Adds to your Intrigus, sharpens the house’s spying and guards it against others’.',
    intro: 'A man who knows which doorkeepers can be bought, and notices when someone has been buying yours.',
    serves: 'Serves the house',
    adds: 'intrigus',
    mainSkill: 'intrigus',
    skills: { rhetoric: [2, 6], martial: [0, 3], intrigus: [5, 9] },
    names: ['Syrus', 'Geta', 'Davus', 'Tiro', 'Lucrio', 'Phormio', 'Sannio', 'Milphio', 'Sagaristio', 'Toxilus'],
    origins: ['A freedman', 'A Campanian', 'A Greek from Tarentum', 'A Greek from Rhegion'],
  },
  {
    id: 'lieutenant',
    name: 'Lieutenant',
    icon: '⚔️',
    does: 'A soldier in your service who can take an officer’s post.',
    intro: 'An old soldier who can take an officer’s post in a consul’s army.',
    serves: 'Waits for a post',
    many: true,
    mainSkill: 'martial',
    skills: { rhetoric: [1, 4], martial: [5, 9], intrigus: [1, 4] },
    names: [
      'Aulus Caedicius', 'Manius Otacilius', 'Spurius Carvilius', 'Titus Mamilius', 'Gaius Duilius',
      'Lucius Siccius', 'Quintus Petronius', 'Marcus Calpurnius', 'Publius Decius', 'Sextus Digitius',
      'Gnaeus Marcius', 'Decimus Laetorius',
    ],
    origins: [VETERAN_ORIGIN, 'A Samnite', 'A Campanian', 'A Latin from Praeneste'],
  },
];

/** The roles a house keeps one of. */
export const HOUSEHOLD_ROLES = STAFF_ROLES.filter(r => !r.many);


/** The traits a candidate can arrive with. */
export const STAFF_TRAITS = [
  'sharp_mind', 'silver_tongue', 'iron_will', 'aggressive', 'content', 'ambitious', 'cautious',
  'heavy_drinker', 'pious', 'impious',
];
