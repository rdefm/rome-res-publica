// Ticket 04 — content lint. A mistyped effect token, or a reference to an event
// that doesn't exist, fails here naming the file, event, choice and bad token.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import * as fs from 'fs';
import * as path from 'path';
import { collectEffectSources } from '../scripts/contentEffects';
import type { EffectSource } from '../scripts/contentEffects';
import { ALL_EVENT_POOLS } from '../src/data/eventPools';
import { ALL_CITIES } from '../src/data/cityDefinitions';
import { CITY_EVENTS } from '../src/data/cityEvents';
import { STARTING_CLANS } from '../src/data/startingClans';
import { parseSegment } from '../src/engine/effectRegistry';
import type { EffectRef } from '../src/engine/effectRegistry';
import { splitEffect } from '../src/engine/effectTokens';
import { applyEffectString } from '../src/engine/resourceEngine';
import { CITY_EVENT_TOKEN, getForeignWarTargetEnemyId } from '../src/engine/cityEngine';
import { INITIAL_STATE } from '../src/state/gameStore';

const ROOT = path.join(__dirname, '..');

const EVENT_IDS = new Set(ALL_EVENT_POOLS.flatMap(p => p.defs.map(d => d.id)));

const KNOWN_REFS: Record<EffectRef, Set<string>> = {
  event: EVENT_IDS,
  leader: new Set(STARTING_CLANS.flatMap(c => c.leaders.map(l => l.id))),
  city: new Set(ALL_CITIES.map(c => c.id)),
  enemy: new Set(['carthage', ...ALL_CITIES.map(getForeignWarTargetEnemyId)]),
};

function lintEffects(sources: EffectSource[]): string[] {
  const problems: string[] = [];
  for (const { where, effect } of sources) {
    for (const segment of splitEffect(effect)) {
      const parsed = parseSegment(segment);
      if (!parsed.ok) {
        problems.push(`${where}: ${parsed.reason}`);
        continue;
      }
      parsed.spec.params.forEach((param, i) => {
        const value = parsed.token.args[i];
        if (param.ref && value !== undefined && !KNOWN_REFS[param.ref].has(value)) {
          problems.push(`${where}: '${segment}': no such ${param.ref} '${value}'`);
        }
      });
    }
  }
  return problems;
}

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(entry => {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return sourceFiles(rel);
    return /\.tsx?$/.test(entry.name) ? [rel] : [];
  });
}

const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');

describe('content lint — effect strings', () => {
  test('every effect string uses registered tokens with valid arguments', () => {
    expect(lintEffects(collectEffectSources())).toEqual([]);
  });

  test('a mistyped token or reference is reported with where it is', () => {
    const where = 'src/data/events.ts › evt-x › pay.successEffect';
    expect(lintEffects([{ where, effect: 'fides+1|denari-15' }]))
      .toEqual([`${where}: unknown effect token 'denari-15'`]);
    expect(lintEffects([{ where, effect: 'nextEvent:evt-gone' }]))
      .toEqual([`${where}: 'nextEvent:evt-gone': no such event 'evt-gone'`]);
    expect(lintEffects([{ where, effect: 'addClient:publicSuport' }]))
      .toEqual([`${where}: 'addClient:publicSuport': bad type`]);
  });

  test('every city event effect matches the city grammar', () => {
    const problems = CITY_EVENTS.flatMap(event => event.options.flatMap(option =>
      (['successEffect', 'failureEffect'] as const).flatMap(field =>
        (option[field] ?? '').split(',').map(s => s.trim()).filter(Boolean)
          .filter(segment => !CITY_EVENT_TOKEN.test(segment))
          .map(segment => `src/data/cityEvents.ts › ${event.id} › ${option.id}.${field}: '${segment}'`)
      )
    ));
    expect(problems).toEqual([]);
  });
});

describe('content lint — event references', () => {
  test('every EventDef array in src/data is in ALL_EVENT_POOLS', () => {
    const declared = sourceFiles('src/data').flatMap(file =>
      [...read(file).matchAll(/export const (\w+): EventDef\[\]/g)].map(m => m[1])
    );
    expect(declared.sort()).toEqual(ALL_EVENT_POOLS.map(p => p.name).sort());
  });

  test('every nextEventId points at an event', () => {
    const problems = ALL_EVENT_POOLS.flatMap(pool => pool.defs.flatMap(def => def.choices.flatMap(choice =>
      (['nextEventId', 'nextEventIdOnSuccess', 'nextEventIdOnFailure'] as const)
        .filter(field => choice[field] !== undefined && !EVENT_IDS.has(choice[field]!))
        .map(field => `${pool.file} › ${def.id} › ${choice.id}.${field}: no such event '${choice[field]}'`)
    )));
    expect(problems).toEqual([]);
  });

  test('every event id force-injected from code exists', () => {
    const dirs = ['src/engine', 'src/state', 'src/components', 'src/screens', 'src/utils'];
    const problems = dirs.flatMap(sourceFiles).flatMap(file =>
      [...read(file).matchAll(/['"`](evt-[\w-]+)['"`]/g)]
        .filter(m => !EVENT_IDS.has(m[1]))
        .map(m => `${file}: no such event '${m[1]}'`)
    );
    expect(problems).toEqual([]);
  });

  // `evt-war-outcome-${outcome}` can't be resolved exactly, but its fixed part
  // must at least begin some event id.
  test('every templated event id starts like a real event', () => {
    const problems = ['src/engine', 'src/state', 'src/components', 'src/screens', 'src/utils']
      .flatMap(sourceFiles)
      .flatMap(file => [...read(file).matchAll(/`(evt-[\w-]*)\$\{/g)]
        .filter(m => ![...EVENT_IDS].some(id => id.startsWith(m[1])))
        .map(m => `${file}: no event id starts with '${m[1]}'`)
      );
    expect(problems).toEqual([]);
  });
});

describe('applyEffectString — unknown tokens', () => {
  const rng = () => 0.5;

  test('throws under test and dev', () => {
    expect(() => applyEffectString('denari-15', INITIAL_STATE, { rng }))
      .toThrow("unknown effect token 'denari-15'");
  });

  test('in production warns, skips the bad token and applies the rest', () => {
    const g = global as unknown as { __DEV__: boolean };
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    g.__DEV__ = false;
    try {
      expect(applyEffectString('denari-15', INITIAL_STATE, { rng })).toEqual({});
      expect(applyEffectString('denari-15|fides+2', INITIAL_STATE, { rng }))
        .toEqual({ fides: INITIAL_STATE.fides + 2 });
      expect(warn).toHaveBeenCalledTimes(2);
    } finally {
      g.__DEV__ = true;
      warn.mockRestore();
    }
  });
});
