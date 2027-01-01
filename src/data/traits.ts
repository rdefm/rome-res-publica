// ─── Trait definitions (Feature 5) ───────────────────────────────────────────

import { BALANCE } from './balance';

export interface TraitDefinition {
  id: string;
  name: string;
  icon: string;
  description: string;
  heritable: boolean;
  inheritanceWeight: number; // 0–1 probability multiplier when a parent has it
  skillModifiers: Partial<{
    rhetoric: number;
    martial: number;
    intrigus: number;
  }>;
  /** Paid each season for every member of the player's house who holds it.
   *  Nothing for a clan leader. */
  resourceBonuses?: Partial<{
    lifetimeDignitas: number;
    fides: number;             // consolidated from the former gravitas/gratia bonuses
    imperium: number;
  }>;
  /** Trait ids that cannot be held with this one. Read through
   *  traitEngine.traitsExclude, which applies it both ways. */
  exclusiveWith?: string[];
  /** One of the four temperaments: given to cadets, never rolled for a
   *  generated leader. */
  temperament?: boolean;
  /** A failing: gaining it is bad news and losing it good. Never rolled for a
   *  generated leader. */
  vice?: boolean;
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
    skillModifiers: { rhetoric: 2, martial: 2, intrigus: 2 },
  },
  {
    id: 'ancient_blood',
    icon: '🏺',
    name: 'Ancient Blood',
    description: 'The weight of generations commands respect without a word.',
    heritable: true,
    inheritanceWeight: 0.3,
    skillModifiers: {},
    resourceBonuses: BALANCE.traits.seasonBonus.ancient_blood,
  },
  {
    id: 'ruthless',
    icon: '🗡️',
    name: 'Ruthless',
    description: 'Sentiment is a luxury this mind cannot afford.',
    heritable: true,
    inheritanceWeight: 0.5,
    skillModifiers: { intrigus: 3 },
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
    resourceBonuses: BALANCE.traits.seasonBonus.conqueror,
    exclusiveWith: ['silver_tongue', 'great_orator'],
  },
  {
    id: 'nobilitas',
    icon: '🏛️',
    name: 'Nobilitas',
    description: 'The Consular ancestry speaks louder than any speech.',
    heritable: true,
    inheritanceWeight: 0.25,
    skillModifiers: {},
    resourceBonuses: BALANCE.traits.seasonBonus.nobilitas,
    exclusiveWith: ['ruthless'],
  },
  {
    id: 'father_of_senate',
    icon: '📜',
    name: 'Father of the Senate',
    description: 'Earned through a lifetime of service. The chamber bends to their counsel.',
    heritable: false,
    inheritanceWeight: 0,
    skillModifiers: { rhetoric: 2 },
    resourceBonuses: BALANCE.traits.seasonBonus.father_of_senate,
  },
  {
    id: 'aggressive',
    icon: '🔥',
    name: 'Aggressive',
    description: 'Quick to take offence and quicker to act. Keener to train in Martial, serve and command; less willing to study Rhetoric or work in secret. A brawl of theirs can be answered in kind.',
    heritable: false,
    inheritanceWeight: 0,
    skillModifiers: {},
    temperament: true,
    exclusiveWith: ['cautious'],
  },
  {
    id: 'content',
    icon: '🌿',
    name: 'Content',
    description: 'Asks little of the world. Less willing to train, serve or work in secret, and much less willing to stand for office, take a post, command or go as ambassador. Asking for means, they can be offered a quiet life instead.',
    heritable: false,
    inheritanceWeight: 0,
    skillModifiers: {},
    temperament: true,
  },
  {
    id: 'ambitious',
    icon: '🦅',
    name: 'Ambitious',
    description: 'Means to rise, and watches for the chance. Keener to do almost anything that raises them: train, stand, serve, command, go as ambassador or work in secret. Asking for a place beside you, they can be given a charge of their own.',
    heritable: false,
    inheritanceWeight: 0,
    skillModifiers: {},
    temperament: true,
    exclusiveWith: ['content'],
  },
  {
    id: 'cautious',
    icon: '🦉',
    name: 'Cautious',
    description: 'Slow to commit and hard to rush. Less willing to train in Martial, stand for office, serve, take a post, command or go as ambassador. Their misgivings can be put to work, and if they threaten to leave they will wait when asked.',
    heritable: false,
    inheritanceWeight: 0,
    skillModifiers: {},
    temperament: true,
  },
  {
    id: 'heavy_drinker',
    icon: '🍷',
    name: 'Heavy Drinker',
    description: 'Too fond of the cup. The tongue suffers, but men talk freely over wine.',
    heritable: true,
    inheritanceWeight: 0.1,
    skillModifiers: { rhetoric: -1, intrigus: 1 },
    vice: true,
  },
  {
    id: 'pious',
    icon: '🕯️',
    name: 'Pious',
    description: 'Takes the signs of the gods to heart. Thinks the worse of anyone who goes against an ill omen and is glad of a good one. Receiving an ill omen, or going against it, weighs on them.',
    heritable: false,
    inheritanceWeight: 0,
    skillModifiers: {},
    exclusiveWith: ['impious'],
  },
  {
    id: 'impious',
    icon: '🐔',
    name: 'Impious',
    description: 'Scorns omens. Thinks the better of anyone who goes against an ill one, and the worse of anyone who gives way to it.',
    heritable: false,
    inheritanceWeight: 0,
    skillModifiers: {},
  },
];
