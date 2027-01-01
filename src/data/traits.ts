// ─── Trait definitions (Feature 5) ───────────────────────────────────────────

export interface TraitDefinition {
  id: string;
  name: string;
  icon: string;
  description: string;
  heritable: boolean;
  inheritanceWeight: number; // 0–1 probability multiplier when a parent has it
  skillModifiers: Partial<{
    rhetoric: number;
    auctoritas: number;
    martial: number;
    intrigus: number;
  }>;
  resourceBonuses?: Partial<{
    lifetimeDignitas: number;  // flat bonus per season
    fides: number;             // consolidated from the former gravitas/gratia bonuses
    imperium: number;
  }>;
  /** Trait ids that cannot be held with this one. Read through
   *  traitEngine.traitsExclude, which applies it both ways. */
  exclusiveWith?: string[];
  /** One of the four temperaments: given to cadets, never rolled for a
   *  generated leader. */
  temperament?: boolean;
}

export const TRAIT_DEFINITIONS: TraitDefinition[] = [
  {
    id: 'sharp_mind',
    icon: '🧠',
    name: 'Sharp Mind',
    description: 'A razor intellect that cuts through deception and rhetoric alike.',
    heritable: true,
    inheritanceWeight: 0.6,
    skillModifiers: { intrigus: 3, rhetoric: 2 },
  },
  {
    id: 'soldier_born',
    icon: '🛡️',
    name: 'Soldier Born',
    description: 'Raised on martial discipline. The battlefield holds no fear.',
    heritable: true,
    inheritanceWeight: 0.5,
    skillModifiers: { martial: 4 },
    exclusiveWith: ['silver_tongue'],
  },
  {
    id: 'silver_tongue',
    icon: '🍯',
    name: 'Silver Tongue',
    description: 'Words flow like honey — and sting like a blade.',
    heritable: true,
    inheritanceWeight: 0.55,
    skillModifiers: { rhetoric: 4 },
    exclusiveWith: ['soldier_born'],
  },
  {
    id: 'iron_will',
    icon: '⛓️',
    name: 'Iron Will',
    description: 'Unmovable under pressure. All endeavours pursued with relentless focus.',
    heritable: true,
    inheritanceWeight: 0.45,
    skillModifiers: { rhetoric: 2, auctoritas: 2, martial: 2, intrigus: 2 },
  },
  {
    id: 'ancient_blood',
    icon: '🏺',
    name: 'Ancient Blood',
    description: 'The weight of generations commands respect without a word.',
    heritable: true,
    inheritanceWeight: 0.3,
    skillModifiers: { auctoritas: 5 },
    resourceBonuses: { lifetimeDignitas: 3 },
  },
  {
    id: 'ruthless',
    icon: '🗡️',
    name: 'Ruthless',
    description: 'Sentiment is a luxury this mind cannot afford.',
    heritable: true,
    inheritanceWeight: 0.5,
    skillModifiers: { intrigus: 3, auctoritas: -2 },
    exclusiveWith: ['iron_will'],
  },
  {
    id: 'great_orator',
    icon: '📣',
    name: 'Great Orator',
    description: 'The Senate falls silent when this voice rises.',
    heritable: true,
    inheritanceWeight: 0.4,
    skillModifiers: { rhetoric: 6 },
    exclusiveWith: ['ruthless'],
  },
  {
    id: 'conqueror',
    icon: '⚔️',
    name: 'Conqueror',
    description: 'Born to lead armies. Defeat is not in the vocabulary.',
    heritable: true,
    inheritanceWeight: 0.3,
    skillModifiers: { martial: 5 },
    resourceBonuses: { imperium: 3 },
    exclusiveWith: ['silver_tongue', 'great_orator'],
  },
  {
    id: 'nobilitas',
    icon: '🏛️',
    name: 'Nobilitas',
    description: 'The Consular ancestry speaks louder than any speech.',
    heritable: true,
    inheritanceWeight: 0.25,
    skillModifiers: { auctoritas: 4 },
    resourceBonuses: { lifetimeDignitas: 5 },
    exclusiveWith: ['ruthless'],
  },
  {
    id: 'father_of_senate',
    icon: '📜',
    name: 'Father of the Senate',
    description: 'Earned through a lifetime of service. The chamber bends to their counsel.',
    heritable: false,
    inheritanceWeight: 0,
    skillModifiers: { auctoritas: 3, rhetoric: 2 },
    resourceBonuses: { fides: 5 },
  },
  {
    id: 'aggressive',
    icon: '🔥',
    name: 'Aggressive',
    description: 'Quick to take offence and quicker to act.',
    heritable: false,
    inheritanceWeight: 0,
    skillModifiers: {},
    temperament: true,
  },
  {
    id: 'content',
    icon: '🌿',
    name: 'Content',
    description: 'Asks little of the world.',
    heritable: false,
    inheritanceWeight: 0,
    skillModifiers: {},
    temperament: true,
  },
  {
    id: 'ambitious',
    icon: '🦅',
    name: 'Ambitious',
    description: 'Means to rise, and watches for the chance.',
    heritable: false,
    inheritanceWeight: 0,
    skillModifiers: {},
    temperament: true,
  },
  {
    id: 'cautious',
    icon: '🦉',
    name: 'Cautious',
    description: 'Careful with money and careful with words.',
    heritable: false,
    inheritanceWeight: 0,
    skillModifiers: {},
    temperament: true,
  },
];
