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
import type { EffectRef } from '../src/engine/effectRegistry';
import { lintEffectString, lintPackage } from '../src/engine/packageLint';
import type { LintRefs } from '../src/engine/packageLint';
import { EVENT_PACKAGES } from '../src/data/packages';
import { EVENT_IMAGES } from '../src/data/eventImages';
import { applyEffectString } from '../src/engine/resourceEngine';
import { CITY_EVENT_TOKEN, getForeignWarTargetEnemyId } from '../src/engine/cityEngine';
import { INITIAL_STATE } from '../src/state/gameStore';

const ROOT = path.join(__dirname, '..');

const DEF_IDS = ALL_EVENT_POOLS.flatMap(p => p.defs.map(d => d.id));
const EVENT_IDS = new Set([...DEF_IDS, ...EVENT_PACKAGES.map(p => p.id)]);

const KNOWN_REFS: Record<EffectRef, Set<string>> = {
  event: EVENT_IDS,
  // Ids made during play: content can only name these through a cast role.
  client: new Set(),
  character: new Set(),
  leader: new Set(STARTING_CLANS.flatMap(c => c.leaders.map(l => l.id))),
  city: new Set(ALL_CITIES.map(c => c.id)),
  enemy: new Set(['carthage', ...ALL_CITIES.map(getForeignWarTargetEnemyId)]),
};

function lintEffects(sources: EffectSource[]): string[] {
  return sources.flatMap(({ where, effect }) => lintEffectString(effect, KNOWN_REFS, where));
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

describe('content lint — event packages', () => {
  const refs: LintRefs = { effects: KNOWN_REFS, images: new Set(Object.keys(EVENT_IMAGES)) };

  test('every shipped package is clean', () => {
    expect(EVENT_PACKAGES.flatMap(pkg => lintPackage(pkg, refs))).toEqual([]);
  });

  test('every .json file is listed, and no id is used twice', () => {
    const files = fs.readdirSync(path.join(ROOT, 'src/data/packages')).filter(f => f.endsWith('.json'));
    const listed = files.map(f => JSON.parse(read(`src/data/packages/${f}`)).id);
    expect(listed.sort()).toEqual(EVENT_PACKAGES.map(p => p.id).sort());
    const all = [...DEF_IDS, ...EVENT_PACKAGES.map(p => p.id)];
    expect(all.length).toBe(EVENT_IDS.size);
  });

  const card = (id: string, next?: string, extra: object = {}) => ({
    id, title: 't', body: 'b', image: 'marius-plumber',
    choices: [{ id: 'go', label: 'Go', success: next ? { next } : {} }],
    ...extra,
  });
  const pkg = (...cards: object[]) =>
    ({ id: 'pkg-x', trigger: 'queued', conditions: [], weight: 1, start: 'a', cards });

  test.each([
    ['a broken link', pkg(card('a', 'gone')), "pkg-x › a › go.success: broken link: no card 'gone'"],
    ['an unknown token', pkg(card('a', undefined, {
      choices: [{ id: 'go', label: 'Go', success: { effects: 'denari-15' } }],
    })), "pkg-x › a › go.success: unknown effect token 'denari-15'"],
    ['an unreachable card', pkg(card('a'), card('b')), 'pkg-x › b: unreachable card'],
    ['a loop', pkg(card('a', 'b'), card('b', 'a')), 'pkg-x › a: loop back to this card'],
    ['a missing image', pkg(card('a', undefined, { image: 'nope' })), "pkg-x › a: missing image 'nope'"],
  ])('reports %s', (_name, content, problem) => {
    expect(lintPackage(content, refs)).toEqual([problem]);
  });

  test('reports an event that queues itself', () => {
    const content = pkg(card('a', undefined, {
      choices: [{ id: 'go', label: 'Go', success: { effects: 'nextEvent:pkg-x' } }],
    }));
    const selfRefs = { ...refs, effects: { ...refs.effects, event: new Set(['pkg-x']) } };
    expect(lintPackage(content, selfRefs)).toEqual(['pkg-x › a › go.success: loop: the event queues itself']);
  });

  const casting = (body: string, effects?: string) => ({
    ...pkg(card('a', undefined, { body, choices: [{ id: 'go', label: 'Go', success: effects ? { effects } : {} }] })),
    cast: [{ role: 'friend', from: 'client' }],
  });

  test('accepts a filled role in text and effects', () => {
    expect(lintPackage(casting('{friend} of the {gensPlural}', 'loseClient:{friend}'), refs)).toEqual([]);
  });

  test.each([
    ['in text', casting('{stranger} waits'), "pkg-x › a: unfilled role 'stranger'"],
    ['in an effect', casting('b', 'leaderRel:{rival}:+1'), "pkg-x › a › go: unfilled role 'rival'"],
    ['by a text placeholder in an effect', casting('b', 'setFlag:{gensName}:true'), "pkg-x › a › go: unfilled role 'gensName'"],
    ['in a modifier label', pkg(card('a', undefined, {
      choices: [{
        id: 'go', label: 'Go', success: {}, failure: {},
        check: { base: 50, modifiers: [{ type: 'condition', condition: { type: 'campaigning' }, label: '{ally} helps', bonus: 5 }] },
      }],
    })), "pkg-x › a › go: unfilled role 'ally'"],
  ])('reports an unfilled role %s', (_name, content, problem) => {
    expect(lintPackage(content, refs)).toEqual([problem]);
  });

  test('reports a role used as the wrong kind of person', () => {
    expect(lintPackage(casting('b', 'leaderRel:{friend}:+1'), refs))
      .toEqual(["pkg-x › a › go.success: 'leaderRel:{friend}:+1': 'friend' is a client role, not a leader"]);
  });

  test('reports a follow-up to a card that is not there', () => {
    const content = pkg(card('a', undefined, {
      choices: [{ id: 'go', label: 'Go', success: { followUp: { card: 'gone', after: 2 } } }],
    }));
    expect(lintPackage(content, refs)).toEqual(["pkg-x › a › go.success: broken link: no card 'gone'"]);
  });

  test('reports a misspelt field', () => {
    expect(lintPackage(pkg(card('a', undefined, { bodyy: 'x' })), refs)).toHaveLength(1);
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
