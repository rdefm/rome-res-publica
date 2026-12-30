// ─── War Events ───────────────────────────────────────────────────────────────
// Phase 3, Chunk P3-B — the Punic War's scripted beats: ignition, ~5 periodic
// events, and the three outcome-specific terminal notices. Kept in a separate
// file per the plan's file list rather than appended to data/events.ts (which
// CLAUDE.md already flags as edit-surgically-only at ~1150+ lines).
//
// Not spread into EVENT_DEFS — turnSequencer.ts's random-pool call site uses
// [...EVENT_DEFS, ...WAR_EVENT_DEFS] instead (see that file's step 12), and
// eventEngine.getEventDef / gameStore.resolveEvent's combined lookup both
// search this pool too.
//
// Content note: no rome-event-writing-guide.md exists in this repo yet (the
// plan assumes one) — tone/length/schema below are inferred directly from
// events.ts's existing content, which is the more reliable source anyway.

import type { EventDef } from '../models/event';

// The envoy's identity in evt-messana-appeal
// depends on whether the player already holds Vibius (mamertine_captain) as
// a client, which turnSequencer.ts checks at injection time (state, not
// content, decides this — the event def itself only supplies the fallback).
// Exported so turnSequencer can select it without duplicating the prose.
export const MESSANA_APPEAL_BODY_VIBIUS =
  'Vibius stands before the Senate himself — the Mamertine captain the player has already met, ' +
  'already courted, already named a client of the house. He does not plead like a stranger. ' +
  '"You know me, Domine. You know what Messana is worth, and what it costs to lose it. My men ' +
  'held that city with nothing but our own arms. We ask Rome for what a client asks of his patron — ' +
  'not charity, but help." Everyone in the Curia understands what answering him means: a fleet ' +
  'across the strait, and very likely a war with Carthage that no one alive has yet had to fight.';

// Said instead when the Senate has just debated the aid and not agreed.
export const MAMERTINE_APPEAL_BODY_AFTER_DEBATE =
  'The Senate could not agree whether to aid Messana, and gave no advice. The consuls take it to the ' +
  'people, with the Mamertine envoys beside them in the Forum. Answering them means a fleet across ' +
  'the strait, and very likely a war with Carthage that no one alive has yet had to fight.';

export const WAR_EVENT_DEFS: EventDef[] = [

  // ─── Ignition ────────────────────────────────────────────────────────────
  // weight: 0 — never enters the random pool. turnSequencer.ts step 12
  // force-injects this specific defId once (guard: no 'carthage' entry in
  // state.wars yet AND flags['messanaResolved'] not yet set) matching the
  // plan's "fires in the first or second year" gate.
  //
  // Mediterranean-provinces plan, chunk MP-E: this replaces the old
  // evt-war-mamertines (which guaranteed a Carthage war no matter which of
  // its 3 choices was picked). That collided with MP-B's province model,
  // where messana's ProvinceDefinition.conquestFlag is 'messanaJoinsRome' —
  // evt-war-mamertines never set it, so Messana could never actually flip to
  // Rome even after "winning" the war it started. This event closes that
  // loop (see the 'answer-the-call' choice) and, per an explicit product
  // decision, also opens a real (if difficult) way to avoid the war
  // entirely: 'refuse' tables a low-support Senate bill rather than
  // resolving instantly — if it fails (the likelier outcome), the Senate
  // overrules the player and the war starts anyway. Avoiding a Carthage war
  // no longer permanently locks out the other 9 Mediterranean provinces
  // (whose only path to Rome is a treaty ending one, per MP-F) because a
  // separate, general foreign-relations war-declaration mechanic (planned
  // separately) gives an alternate route to war if Messana peace holds.

  {
    id: 'evt-messana-appeal',
    title: 'The Mamertine Envoys',
    bodyText:
      'A delegation from Messana stands in the Forum, dust of the Sicilian roads still on their ' +
      'boots. The Mamertines who hold the city are caught between Hiero of Syracuse and a Carthaginian ' +
      'garrison already inside their walls, and they have come to Rome for help none of their neighbours ' +
      'will give. Everyone in the Curia understands what answering them means: a fleet across the ' +
      'strait, and very likely a war with Carthage that no one alive has yet had to fight.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      {
        id: 'answer-the-call',
        label: 'Answer the Mamertine call — send the fleet',
        successEffect: 'setFlag:messanaResolved:true|setFlag:messanaJoinsRome:true|startWar:carthage:major:8|crisis-war+15|fides+5',
        failureEffect: '',
        successText:
          'The vote carries. Legions embark for the strait before Carthage\'s garrison in Messana ' +
          'can be reinforced — the Republic has chosen its first war beyond Italy, and there is no ' +
          'talking its way back out of one now.',
      },
      {
        id: 'refuse',
        label: 'Argue for refusal — Sicily is not worth a war with Carthage',
        successEffect: 'setFlag:messanaResolved:true|tableRefuseMamertineBill',
        failureEffect: '',
        successText:
          'You make the case plainly: Rome has no business bleeding for Campanian mercenaries who ' +
          'seized a Greek city by treachery in the first place. Not everyone in the chamber agrees. ' +
          'A motion against answering the Mamertines is tabled in the Senate — whether it can find ' +
          'enough support is another matter entirely.',
      },
    ],
  },

  // ─── Periodic war events (~5) ────────────────────────────────────────────
  // Gated on flags['war-active-major'] (mirrored from state.wars each season
  // by warEngine.processWarSeason — see that file's flag-mirror block) rather
  // than a new EventCondition variant; matches the codebase's existing
  // counter/flag idiom (seasonsSinceAedileGames, mandatory-funding-ignored-
  // seasons, etc.) instead of extending models/event.ts. Summer-tagged where
  // the brief calls for the campaign season (Phase 1's seasonal-identity
  // convention); the weariness/peace-feeler pair is season-neutral since they
  // key off the war's duration, not the calendar.

  {
    id: 'evt-war-naval-gamble',
    title: 'A Fleet From a Wreck',
    bodyText:
      'A beached Carthaginian quinquereme, wrecked on the Bruttian coast, has given Roman shipwrights something they never ' +
      'had: a design to copy. The Senate could fund a crash construction of a hundred hulls and put Rome to sea for the first ' +
      'time in her history — or leave the war to the legions and let Carthage keep the water.',
    imageKey: 'portrait-paterfamilias',
    conditions: [{ type: 'flag', key: 'war-active-major', equals: true }],
    weight: 6,
    seasons: [1],
    choices: [
      {
        id: 'fund-fleet',
        label: 'Fund the fleet',
        successEffect: 'denarii-25|crisis-economy+3|warScoreDelta:carthage:7',
        failureEffect: '',
        successText:
          'The treasury groans, but by season\'s end Rome has a fleet where she had none — and Carthage\'s captains, ' +
          'who have never had to reckon with a Roman sail, are caught off guard more than once.',
      },
      {
        id: 'hold-back',
        label: 'Leave the sea to Carthage',
        successEffect: 'warScoreDelta:carthage:-2',
        failureEffect: '',
        successText:
          'The Senate keeps its silver. The legions fight on as they always have — and Carthaginian galleys move ' +
          'Sicilian grain and reinforcements wherever they please, unchallenged.',
      },
    ],
  },

  {
    id: 'evt-war-grain-convoy-raid',
    title: 'Raiders on the Grain Road',
    bodyText:
      'Carthaginian raiders have struck a grain convoy bound for Rome from Sicily. The granaries can absorb the loss, ' +
      'but the mob in the Forum is already asking why the Senate lets Rome\'s bread be stolen at sea while the legions ' +
      'chase glory on land.',
    imageKey: 'portrait-paterfamilias',
    conditions: [{ type: 'flag', key: 'war-active-major', equals: true }],
    weight: 6,
    seasons: [1],
    choices: [
      {
        id: 'escort-convoys',
        label: 'Detach ships to escort the convoys',
        successEffect: 'plebs+6|warScoreDelta:carthage:4',
        failureEffect: '',
        successText:
          'Grain reaches Rome under guard from then on. The plebs notice the Senate acted, and the raiders find ' +
          'easier prey elsewhere.',
      },
      {
        id: 'stay-the-course',
        label: 'The legions stay on the war, not the sea lanes',
        successEffect: 'plebs-5|crisis-unrest+3',
        failureEffect: '',
        successText:
          'The war effort is not diluted for one convoy\'s sake. The Forum grumbles about bread and Carthaginian ' +
          'sails within sight of the coast.',
      },
    ],
  },

  {
    id: 'evt-war-legate-overreach',
    title: 'A Legate\'s Gambit',
    bodyText:
      'A legate in Sicily reports a chance to force a Carthaginian column into open ground before it can retreat behind ' +
      'its walls — if the Senate authorizes him to press the advantage rather than hold the line as ordered. It is the ' +
      'kind of gambit that makes reputations, or ends them.',
    imageKey: 'portrait-paterfamilias',
    conditions: [{ type: 'flag', key: 'war-active-major', equals: true }],
    weight: 5,
    seasons: [1],
    choices: [
      {
        id: 'authorize-gambit',
        label: 'Authorize the gambit',
        skillCheck: { characterId: 'player', skill: 'martial', difficulty: 6 },
        successEffect: 'warScoreDelta:carthage:10',
        failureEffect: 'crisis-war+8|warScoreDelta:carthage:-4',
        successText:
          'Your read on the field proves sound — the legate presses forward and catches the column in open ground. ' +
          'It is a clean, decisive action, and word of it travels fast.',
        failureText:
          'The gambit collapses. The legate is drawn into ground he cannot hold, and the retreat costs more than the ' +
          'caution he was originally ordered to keep would have.',
      },
      {
        id: 'forbid-gambit',
        label: 'Forbid it — hold the line',
        successEffect: '',
        failureEffect: '',
        successText: 'You order the legate to hold as instructed. The chance passes; so does the risk.',
      },
    ],
  },

  {
    id: 'evt-war-weariness-murmur',
    title: 'A Murmur in the Forum',
    bodyText:
      'The war has run long enough that the Forum has stopped asking when Rome will win it and started asking when it ' +
      'will end. No one says it should end badly — only that it has gone on, and on, and the men it has taken are not coming back.',
    imageKey: 'portrait-paterfamilias',
    conditions: [{ type: 'flag', key: 'war-weariness-high', equals: true }],
    weight: 5,
    choices: [
      {
        id: 'reassure',
        label: 'Speak to the Senate\'s resolve',
        successEffect: 'fides+2',
        failureEffect: '',
        successText: 'You remind the chamber what has already been spent, and what walking away from it would waste. It steadies a few nerves.',
      },
      {
        id: 'let-it-pass',
        label: 'Say nothing — let the mood pass on its own',
        successEffect: '',
        failureEffect: '',
        successText: 'You let it be. The murmur does not grow louder today, but it does not go away either.',
      },
    ],
  },

  {
    id: 'evt-war-carthaginian-feeler',
    title: 'A Quiet Word From Carthage',
    bodyText:
      'An intermediary — a Massaliote grain trader with friends on both sides of the water — passes word that Carthage ' +
      'would listen, quietly, if Rome ever wished to talk terms. Nothing formal. Nothing the Senate could vote on today. ' +
      'Just the knowledge that the door is not shut.',
    imageKey: 'portrait-paterfamilias',
    conditions: [{ type: 'flag', key: 'war-peace-offered', equals: true }],
    weight: 4,
    choices: [
      {
        id: 'note-it',
        label: 'Note it, and say nothing publicly',
        successEffect: 'fides+1',
        failureEffect: '',
        successText:
          'You keep the word to yourself for now — but it is worth knowing that Carthage is tired too, the next ' +
          'time the Senate weighs whether to sue for peace.',
      },
      {
        id: 'dismiss-it',
        label: 'Dismiss it — Rome does not treat from weakness',
        successEffect: '',
        failureEffect: '',
        successText: 'You wave the intermediary off. Whether Carthage tries again is Carthage\'s business.',
      },
    ],
  },

  // ─── Terminal notices ────────────────────────────────────────────────────
  // weight: 0 — fired only via injectNoticeEvent from warEngine.processWarSeason
  // when a 'major' war's terminalOutcome is set this season (see that file's
  // buildTerminalOutcomeNotice). title/bodyText below are fallbacks only —
  // the real per-firing copy is passed dynamically via injectNoticeEvent's
  // opts, same pattern as evt-war-threshold-notice above.
  //
  // TODO(P3-E): route the "Continue" choice to the Epilogue screen once it
  // exists. Until then this dead-ends at the current screen, same treatment
  // as every other notice in this codebase pre-epilogue.

  // Local-war endings, injected by warEngine.processWarSeason. Title/body are
  // overridden with the enemy's name.
  {
    id: 'evt-war-treaty-ratified',
    title: 'Peace With Honour',
    bodyText: 'The Senate has ratified peace. The war is over.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      { id: 'continue', label: 'Continue', successEffect: '', failureEffect: '' },
    ],
  },
  {
    id: 'evt-war-dictated-terms',
    title: 'Terms Dictated',
    bodyText: 'The enemy has dictated terms. The war is over.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      { id: 'continue', label: 'Continue', successEffect: '', failureEffect: '' },
    ],
  },

  {
    id: 'evt-war-outcome-victory',
    title: 'Victory',
    bodyText: 'The war is over. Rome has won it.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      { id: 'continue', label: 'Continue', successEffect: '', failureEffect: '' },
    ],
  },

  {
    id: 'evt-war-outcome-exhaustion',
    title: 'Peace of Exhaustion',
    bodyText: 'The war is over — not a triumph, but an end.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      { id: 'continue', label: 'Continue', successEffect: '', failureEffect: '' },
    ],
  },

  {
    id: 'evt-war-outcome-humbled',
    title: 'Rome Humbled',
    bodyText: 'The war is over. Rome did not win it.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      { id: 'continue', label: 'Continue', successEffect: '', failureEffect: '' },
    ],
  },

  // ─── Refuse-branch outcome notices (Chunk T7) ────────────────────────────
  // weight: 0 — fired only via injectNoticeEvent from turnSequencer.ts's bill
  // resolution step, the moment 'Do Not Answer the Mamertine Call' (built by
  // resourceEngine's tableRefuseMamertineBill) resolves either way. Philon
  // names the lesson the Embassy interlude was staged to teach — that a
  // vote is only ever as strong as the influence behind it.

  {
    id: 'evt-refuse-mamertines-fails',
    title: 'Overruled',
    bodyText:
      'The motion dies in the Curia, buried under the votes of leaders you never courted. ' +
      'Philon: "That is what insufficient influence feels like, Domine. A senator with no clients ' +
      'owed to him, no favours banked, no rapport built — he may still be right, and still lose ' +
      'every vote that matters." The fleet sails for Messana regardless.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      { id: 'continue', label: 'Continue', successEffect: '', failureEffect: '' },
    ],
  },

  {
    id: 'evt-refuse-mamertines-passes',
    title: 'The Senate Holds Back',
    bodyText:
      'Against every expectation, the motion carries — the influence you spent courting the ' +
      'chamber was enough after all. Philon: "Rarely does restraint win a vote, Domine. Remember ' +
      'what it cost to arrange this one." Rome stays out of Sicily, for now.',
    imageKey: 'portrait-paterfamilias',
    conditions: [],
    weight: 0,
    choices: [
      { id: 'continue', label: 'Continue', successEffect: '', failureEffect: '' },
    ],
  },

];
