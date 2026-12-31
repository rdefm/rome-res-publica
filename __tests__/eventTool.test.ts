// Tickets 19 and 20 — the event tool's editing rules, its disk and play-through.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { EVENT_PACKAGES } from '../src/data/packages';
import { viewCard } from '../src/engine/cardRunner';
import {
  addCard, addEffect, cardOfProblem, deleteCard, describeEffect, freeId, flowOf, formatPackage, newPackage, plainProblem,
  removeEffect, renameCard, setDinnerFavour, settleFavour, winFavour, CONDITION_TYPES, newCondition,
} from '../tools/event-tool/model';
import {
  addToIndex, listEvents, problemsWith, publishEvent, readEvent, saveDraft,
} from '../tools/event-tool/files';
import type { Folders } from '../tools/event-tool/files';
import { addImage, readImages } from '../tools/event-tool/images';
import { EVENT_IMAGES } from '../src/data/eventImages';
import { familyOdds, sampleCast, sampleState } from '../tools/event-tool/sample';
import type { FamilyId } from '../tools/event-tool/sample';
import { awaitFollowUp, choose, startPlay } from '../tools/event-tool/play';
import type { Play } from '../tools/event-tool/play';
import { EventPackageSchema } from '../src/engine/packageLint';
import { INITIAL_STATE } from '../src/state/gameStore';
import { START_DEFINITIONS } from '../src/data/startDefinitions';
import type { EventCondition } from '../src/models/event';
import type { EventPackage } from '../src/models/eventPackage';

const image = 'marius-plumber';
const fresh = () => {
  const pkg = newPackage('pkg-new', image);
  pkg.cards[0].body = 'Someone knocks.';
  return pkg;
};

let folders: Folders;
beforeEach(() => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'event-tool-'));
  folders = { live: path.join(root, 'live'), drafts: path.join(root, 'drafts'), images: [image] };
  fs.mkdirSync(folders.live);
  fs.writeFileSync(path.join(folders.live, 'index.ts'),
    "import one from './one.json';\nexport const EVENT_PACKAGES = [one];\n");
  fs.writeFileSync(path.join(folders.live, 'one.json'), formatPackage({ ...fresh(), id: 'pkg-one' }));
});

describe('writing files', () => {
  test('every shipped package survives a round trip, notes and comments included', () => {
    for (const pkg of EVENT_PACKAGES) expect(JSON.parse(formatPackage(pkg))).toEqual(pkg);
    const noted = { ...fresh(), comments: 'harder', privateNotes: 'mine' };
    expect(JSON.parse(formatPackage(noted))).toEqual(noted);
  });
});

describe('cards', () => {
  test('renaming and deleting a card carry its links', () => {
    const pkg = fresh();
    const card = addCard(pkg, image);
    pkg.cards[0].choices[0].success = { next: card.id, followUp: { card: card.id, after: 2 } };
    expect(renameCard(pkg, card.id, 'start')).toBe(false);
    expect(renameCard(pkg, card.id, 'later')).toBe(true);
    expect(pkg.cards[0].choices[0].success).toEqual({ next: 'later', followUp: { card: 'later', after: 2 } });
    expect(deleteCard(pkg, 'start')).toBe(false);
    expect(deleteCard(pkg, 'later')).toBe(true);
    expect(pkg.cards[0].choices[0].success).toEqual({});
  });

  test('the flowchart puts each card below what leads to it', () => {
    const pkg = fresh();
    const a = addCard(pkg, image);
    addCard(pkg, image);
    pkg.cards[0].choices[0].success = { next: a.id };
    const flow = flowOf(pkg);
    expect(flow.nodes.map(n => n.row)).toEqual([0, 1, 2]);
    expect(flow.edges).toEqual([{ from: 'start', to: a.id, kind: 'next', label: 'Continue' }]);
  });
});

describe('preview', () => {
  test('every card of every shipped package can be drawn for the sample family', () => {
    for (const pkg of EVENT_PACKAGES) {
      for (const card of pkg.cards) {
        expect(viewCard(pkg, card.id, sampleState({ owed: [] }), sampleCast(pkg))).not.toBeNull();
      }
    }
  });
});

describe('favours', () => {
  const name = (id: string) => (id === 'cornelius-rufus' ? 'Rufus' : id);

  test('winning, repaying and setting aside write clean effect strings', () => {
    const out = {};
    addEffect(out, winFavour('cornelius-rufus', 'youOwe', 'He spoke: well | loudly'));
    addEffect(out, settleFavour('callIn', 'cornelius-rufus'));
    addEffect(out, settleFavour('forgetMine', 'cornelius-rufus'));
    expect(out).toEqual({
      effects: 'createObligation:cornelius-rufus:youOwe:He spoke, well , loudly'
        + '|spendObligation:cornelius-rufus:theyOwe|cancelObligation:cornelius-rufus:youOwe',
    });
    expect(describeEffect('createObligation:cornelius-rufus:theyOwe:A loan', name)).toBe('Rufus owes you a favour: A loan');
    removeEffect(out, 0);
    removeEffect(out, 0);
    removeEffect(out, 0);
    expect(out).toEqual({});
  });

  test('a dinner favour gets its listing and a guest role, and passes the checks', () => {
    const pkg = fresh();
    setDinnerFavour(pkg, true);
    expect(pkg.trigger).toBe('favour');
    expect(pkg.cast).toEqual([{ role: 'guest', from: 'leader' }]);
    expect(problemsWith(folders, 'new', pkg)).toEqual([]);
    setDinnerFavour(pkg, false);
    expect(pkg.favour).toBeUndefined();
    expect(pkg.trigger).toBe('season');
  });

  test('the preview shows a favour price, and why it is locked', () => {
    const pkg = fresh();
    pkg.cards[0].choices[0].cost = { favour: 'cornelius-rufus' };
    const without = viewCard(pkg, 'start', sampleState({ owed: [] }), sampleCast(pkg))!.choices[0];
    expect(without.costText).toBe('Spends a favour Cn. Cornelius Rufus owes you');
    expect(without.locked).toBe('Cn. Cornelius Rufus owes you no favour.');
    const state = sampleState({ owed: ['cornelius-rufus'] });
    expect(viewCard(pkg, 'start', state, sampleCast(pkg))!.choices[0].locked).toBeUndefined();
  });
});

describe('problems in plain words', () => {
  test('names the card and choice the writer sees', () => {
    const pkg = fresh();
    pkg.cards[0].choices[0].success = { next: 'gone' };
    expect(problemsWith(folders, 'new', pkg).map(p => plainProblem(p, pkg)))
      .toEqual(['Card "New card", choice "Continue", on success: broken link: no card \'gone\'']);
    pkg.cards[0].choices[0].success = {};
    pkg.cards[0].body = '';
    expect(problemsWith(folders, 'new', pkg).map(p => plainProblem(p, pkg)))
      .toEqual(['Card "New card": body is empty']);
  });

  test('a line about a card named like a field still names the card', () => {
    const pkg = fresh();
    pkg.cards[0].image = 'nope';
    const [problem] = problemsWith(folders, 'new', pkg);
    expect(plainProblem(problem, pkg)).toBe('Card "New card": missing image \'nope\'');
    expect(cardOfProblem(problem, pkg)).toBe('start');
    pkg.cards[0].body = '';
    expect(cardOfProblem(problemsWith(folders, 'new', pkg)[0], pkg)).toBe('start');
  });

  test('the id of an event in the game cannot change', () => {
    expect(problemsWith(folders, 'one', { ...fresh(), id: 'pkg-two' }))
      .toEqual(["pkg-two: the id of an event in the game cannot change from 'pkg-one'"]);
  });

  test('an id another event has is a problem', () => {
    expect(problemsWith(folders, 'new', { ...fresh(), id: 'pkg-one' }))
      .toEqual(["pkg-one: another event already has the id 'pkg-one'"]);
  });
});

describe('adding an image', () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);

  test('every image the game lists is found', () => {
    const list = path.join(__dirname, '../src/data/eventImages.ts');
    expect(Object.keys(readImages({ list, folder: '' }))).toEqual(Object.keys(EVENT_IMAGES));
  });

  test('copies it into the game under a free name and lists it', () => {
    const root = path.dirname(folders.live);
    const images = { list: path.join(root, 'data', 'eventImages.ts'), folder: path.join(root, 'assets') };
    fs.mkdirSync(path.dirname(images.list));
    fs.mkdirSync(images.folder);
    fs.writeFileSync(images.list, 'export const EVENT_IMAGES = {\n};\n');
    expect(addImage(images, 'The Old Mill!.PNG', PNG)).toBe('the-old-mill');
    expect(addImage(images, 'the old mill.png', PNG)).toBe('the-old-mill-2');
    expect(fs.readFileSync(images.list, 'utf8'))
      .toContain("  'the-old-mill': require('../assets/the-old-mill.png'),\n");
    expect(readImages(images)['the-old-mill-2']).toBe(path.join(images.folder, 'the-old-mill-2.png'));
    expect(() => addImage(images, 'notes.png', Buffer.from('hello'))).toThrow('PNG or JPG');
  });
});

describe('saving and publishing', () => {
  test('a draft stays out of the game until published', () => {
    const saved = saveDraft(folders, 'new', fresh(), undefined);
    expect(saved.ok).toBe(true);
    expect(fs.existsSync(path.join(folders.live, 'new.json'))).toBe(false);
    expect(listEvents(folders).map(e => [e.name, e.live, e.draft])).toEqual([['new', false, true], ['one', true, false]]);

    const version = readEvent(folders, 'new')!.version;
    expect(publishEvent(folders, 'new', fresh(), version).ok).toBe(true);
    expect(readEvent(folders, 'new')).toMatchObject({ live: true, draft: false, pkg: fresh() });
    expect(fs.readFileSync(path.join(folders.live, 'index.ts'), 'utf8'))
      .toBe("import one from './one.json';\nimport event_new from './new.json';\nexport const EVENT_PACKAGES = [one, event_new];\n");
  });

  test('publishing is refused while problems remain', () => {
    const broken = fresh();
    broken.cards[0].image = 'nope';
    expect(publishEvent(folders, 'new', broken, undefined)).toMatchObject({ ok: false, reason: 'problems' });
    expect(fs.existsSync(path.join(folders.live, 'new.json'))).toBe(false);
  });

  test('a broken package does not replace a good one unless the writer says so', () => {
    const event = readEvent(folders, 'one')!;
    const broken = { ...event.pkg, start: 'gone' };
    expect(saveDraft(folders, 'one', broken, event.version)).toMatchObject({ ok: false, reason: 'problems' });
    expect(readEvent(folders, 'one')!.draft).toBe(false);
    expect(saveDraft(folders, 'one', broken, event.version, true).ok).toBe(true);
    // Already broken, so there is nothing good to protect.
    expect(saveDraft(folders, 'one', broken, readEvent(folders, 'one')!.version).ok).toBe(true);
  });

  test('a file changed since it was opened is not overwritten', () => {
    const { version, pkg } = readEvent(folders, 'one')!;
    fs.writeFileSync(path.join(folders.live, 'one.json'), formatPackage({ ...pkg, weight: 9 }));
    expect(saveDraft(folders, 'one', pkg, version)).toMatchObject({ ok: false, reason: 'conflict' });
    expect(publishEvent(folders, 'one', pkg, version)).toMatchObject({ ok: false, reason: 'conflict' });
  });

  test('a change to the game copy is noticed beneath a draft', () => {
    saveDraft(folders, 'one', readEvent(folders, 'one')!.pkg, readEvent(folders, 'one')!.version);
    const { version, pkg } = readEvent(folders, 'one')!;
    fs.writeFileSync(path.join(folders.live, 'one.json'), formatPackage({ ...pkg, weight: 9 }));
    expect(publishEvent(folders, 'one', pkg, version)).toMatchObject({ ok: false, reason: 'conflict' });
  });

  test('a file that cannot be read is listed, not fatal', () => {
    fs.writeFileSync(path.join(folders.live, 'torn.json'), '{ "id": ');
    expect(listEvents(folders).find(e => e.name === 'torn')!.error).toBeDefined();
    expect(problemsWith(folders, 'new', fresh())).toEqual([]);
  });

  test('imported names are never reserved words or repeats', () => {
    const source = "import a1 from './a1.json';\nexport const EVENT_PACKAGES = [a1];\n";
    expect(addToIndex(source, 'a-1')).toContain("import a1_2 from './a-1.json';");
    expect(addToIndex(source, 'for')).toContain("import event_for from './for.json';");
    expect(freeId('person', ['person', 'person2'], '')).toBe('person3');
  });

  test('a file name cannot reach outside the folders', () => {
    expect(() => saveDraft(folders, '../x', fresh(), undefined)).toThrow('not a file name');
  });

  test('index.ts is left alone for a package already listed', () => {
    const source = "import one from './one.json';\nexport const EVENT_PACKAGES = [one];\n";
    expect(addToIndex(source, 'one')).toBe(source);
  });
});

describe('condition pickers', () => {
  test('every kind of condition starts out as one the checks accept', () => {
    for (const type of Object.keys(CONDITION_TYPES) as EventCondition['type'][]) {
      const pkg = { ...fresh(), conditions: [newCondition(type)] };
      expect(EventPackageSchema.safeParse(pkg).success).toBe(true);
    }
  });
});

describe('sample families', () => {
  test.each(['standard', 'sergii'] as FamilyId[])('a new %s family matches the game', family => {
    const game = { ...INITIAL_STATE, ...START_DEFINITIONS.find(s => s.id === family)!.stateOverrides };
    const sample = sampleState({ family });
    for (const key of [
      'denarii', 'fides', 'lifetimeDignitas', 'crisisLevel', 'rome', 'family', 'clients',
      'gensName', 'gensSurname', 'gensPlural',
    ] as const) {
      expect([key, sample[key]]).toEqual([key, (game as any)[key] ?? []]);
    }
    for (const track of ['war', 'unrest', 'constitution', 'economy'] as const) {
      expect(sample.crisis[track].level).toBe(game.crisis[track].level);
    }
  });

  test('odds are given for both families, with why an event would not reach one', () => {
    const pkg = fresh();
    pkg.cards[0].choices[0].check = { base: 40, modifiers: [{ type: 'skill', skill: 'rhetoric', perPoint: 5 }] };
    pkg.conditions = [{ type: 'resource', key: 'denarii', op: 'gte', value: 150 }];
    const brutii = familyOdds(pkg, 'start', 'standard');
    const sergii = familyOdds(pkg, 'start', 'sergii');
    expect(brutii.choices.go.odds).toBeGreaterThan(40);
    expect(sergii.choices.go.odds).toBeGreaterThan(40);
    expect(brutii.barred).toEqual([]);
    expect(sergii.barred).toEqual(['1 of its conditions do not hold at the start']);
  });
});

describe('play-through', () => {
  const branching = (): EventPackage => {
    const pkg = fresh();
    pkg.cast = [{ role: 'friend', from: 'client' }];
    const next = addCard(pkg, image);
    pkg.cards[0].choices[0] = {
      id: 'go', label: 'Ask {friend}', cost: { denarii: 10 },
      check: { base: 50, modifiers: [] },
      success: { effects: 'fides+5', next: next.id }, failure: { effects: 'fides-5', next: next.id },
    };
    next.choices[0].success = { effects: 'loseClient:{friend}', followUp: { card: 'start', after: 2 } };
    return pkg;
  };
  const playing = (made: Play | string): Play => {
    if (typeof made === 'string') throw new Error(made);
    return made;
  };

  test('runs from the chosen state, card by card, through a follow-up', () => {
    const pkg = branching();
    const start = playing(startPlay(pkg, { denarii: 40 }, 7));
    const first = choose(pkg, start, 'go');
    expect(first.state.denarii).toBe(30);
    expect([25, 35]).toContain(first.state.fides);
    expect(first.instance!.cardId).toBe('card');

    const ended = choose(pkg, first, 'go');
    expect(ended.instance).toBeUndefined();
    expect(ended.state.clients).toEqual([]);

    // The only client has gone and the card names no fallback.
    const later = awaitFollowUp(ended);
    expect(later.instance).toBeUndefined();
    expect(later.state).toMatchObject({ turnNumber: 3, seasonIndex: 2, scheduledFollowUps: [] });
    expect(later.log[later.log.length - 1]).toContain('dropped');
  });

  test('the same seed gives the same play, and another can differ', () => {
    const pkg = branching();
    const run = (seed: number) => choose(pkg, playing(startPlay(pkg, {}, seed)), 'go').state.fides;
    expect(run(3)).toBe(run(3));
    expect(new Set(Array.from({ length: 20 }, (_, seed) => run(seed))).size).toBe(2);
  });

  test('an event called by the last card is reported', () => {
    const pkg = fresh();
    pkg.cards[0].choices[0].success = { effects: 'nextEvent:pkg-manumission' };
    const ended = choose(pkg, playing(startPlay(pkg, {}, 1)), 'go');
    expect(ended.log).toContain('Calls the event pkg-manumission');
  });

  test('a locked choice changes nothing, and an empty cast is refused', () => {
    const pkg = branching();
    const poor = playing(startPlay(pkg, { denarii: 0 }, 1));
    expect(choose(pkg, poor, 'go')).toBe(poor);
    expect(typeof startPlay(pkg, { clients: { publicSupport: 0 } }, 1)).toBe('string');
  });

  test('every choice of every shipped package can be taken for both families', () => {
    for (const pkg of EVENT_PACKAGES as EventPackage[]) {
      for (const family of ['standard', 'sergii'] as FamilyId[]) {
        for (const card of pkg.cards) {
          for (const choice of card.choices) {
            const play = startPlay(pkg, {
              family, denarii: 1000, fides: 100, clients: { muscle: 2, publicSupport: 2, votingSway: 2 },
            }, 1);
            if (typeof play === 'string') continue;
            expect(() => choose(pkg, { ...play, instance: { ...play.instance!, cardId: card.id } }, choice.id))
              .not.toThrow();
          }
        }
      }
    }
  });
});
