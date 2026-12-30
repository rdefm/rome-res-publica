# 47 — Office powers follow the men who hold them

**What to build:** Whatever an office grants works for every office the family holds, not only the last one won.

**Blocked by:** 46 — Each man of the house keeps his own office.

**Relevant files:** `src/data/offices.ts`, `src/engine/officeActionEngine.ts`, `src/engine/munificenceEngine.ts`, `src/engine/eventEngine.ts`, `src/engine/agendaEngine.ts`, `src/engine/ambitionEngine.ts`, `src/engine/campaignMovesEngine.ts`, `src/components/war/NegotiationScreen.tsx`, `src/components/curia/PatronageCard.tsx`, `src/components/provinciae/MusterPickerModal.tsx`, `src/screens/ProvinciaeScreen.tsx`

**Status:** ready-for-agent

Decided by the design lead: the family uses an office's powers whichever man holds it, as the player runs the whole house.

- [ ] Office actions are offered for every office held
- [ ] An action that uses a man's skills uses the holder's
- [ ] Muster and levy permission follows the holder
- [ ] The aedile's discount, the consul's treaty powers, events, ambitions and reminders see every office held
- [ ] Two men in office both show in the agenda when their terms near an end
