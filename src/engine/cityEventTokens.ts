// The grammar of a city event's effects ('rel:+8,corruption:-5'), and which
// packages are city events. Kept apart from cityEngine so the lint can use it.

import type { EventPackage } from '../models/eventPackage';

export const CITY_EVENT_TOKEN = /^(rel|corruption|gold|infra|localSupport|lifetimeDignitas|fides|imperium):([+-]\d+)$/;

export const splitCityEffect = (effect: string) => effect.split(',').map(s => s.trim()).filter(Boolean);

export const isCityEvent = ({ trigger }: Pick<EventPackage, 'trigger'>) =>
  trigger === 'governor' || trigger === 'ambassador';
