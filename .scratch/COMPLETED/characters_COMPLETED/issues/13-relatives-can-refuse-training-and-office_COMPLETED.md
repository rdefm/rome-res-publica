# 13 — Relatives can refuse: training and office

**What to build:** A relative asked to train or stand for office may say no. The player sees the chance of agreement and the reasons before asking. A refusal gives a reply and costs nothing.

**Blocked by:** 10

**Relevant files:** new `src/engine/requestEngine.ts`, `src/state/gameStore.ts` (`trainCharacter`, `declareFamilyCampaign`, `declareTribuneCandidate`, `actionRng`), `src/utils/seededRng.ts`, `src/data/balance.ts`, `src/components/cursus/{OfficeCard,OfficesPanel}.tsx`, `src/components/shared/EventChoice.tsx` (odds display), the character view from ticket 04

**Spec:** `.scratch/characters/spec.md`

**Status:** ready-for-agent

- The chance comes from loyalty stage, traits, and whether the request helps or hurts their ambition. If the ambition is unknown, the reason says only that something is holding them back or drawing them on.
- A Loyal or Wavering person agrees unless the request clashes with a trait or ambition. Defiant and Estranged people may refuse anything.
- *Aggressive*, *content*, *ambitious* and *cautious* get their effect on requests here.
- The roll uses the run's seed for that person, request and season. Asking again in the same season gives the same answer unless the odds have changed. Agreed with the design lead on 2027-01-01.
- The pater never refuses himself.

- [x] Training and candidacy show the chance and its reasons before asking, in the same odds display as event choices
- [x] A Defiant son can refuse; nothing is spent; the shown odds match the rule
- [x] The reply is shown, and no button is silently disabled
- [x] Asking twice in a season gives the same answer if nothing changed, also after a reload
- [x] Each of the four personality traits changes the odds of a request, and its description says so
- [x] The commit message says what changes in play
- [x] A save made before this ticket still loads; new save fields are in the schema, and the save version is not raised
- [x] Glossary entries cover any new player-facing term, and `SITEMAP.md` is current
- [x] `npm test` and `npx tsc --noEmit` pass with zero errors


## Comments

- From ticket 10: what helps and hurts each ambition is in `src/data/personalAmbitions.ts` (`helps`, `hurts`, `completes`, `impossible`), a first guess the design lead has yet to check. See the roster in ticket 10.

- Done 2027-01-01. A first guess for the design lead to check, all in `BALANCE.requests`: the chance starts at 100 (Loyal, Wavering), 60 (Defiant) or 30 (Estranged); a helping ambition adds 25 and a hurting one takes 35; it never falls below 5, and Defiant or Estranged never rises above 95.
- Trait effects, also a first guess: Aggressive +20 Martial training, −20 Rhetoric training. Content −10 any training, −35 office. Ambitious +10 any training, +20 office. Cautious −20 Martial training, −20 office.
- The screens were not tried on a device or simulator.
