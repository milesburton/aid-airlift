# Aid airlift: plan (agreed 2026-11-25)

## Decisions

- Viewers are over 21; real events may be shown frankly.
- Setting: Somalia 1992 to 1993, Baidoa first.
- The viewer only observes. Everything plays automatically.
- Isometric view, real-world data only, external assets where needed.

## Structure

The Air Force history (both parts) guides the story. Aid is the thread: how it
got in, what obstructed it, and what happened to it when the mission changed.

| Chapter                 | Dates                | Place     | Shows                                  |
| ----------------------- | -------------------- | --------- | -------------------------------------- |
| 1 Famine and airlift    | to Dec 1992          | Baidoa    | Flights, distribution, looting         |
| 2 Troops secure the aid | Dec 1992 to May 1993 | Baidoa    | Escorted distribution                  |
| 3 From aid to war       | May to Sep 1993      | Mogadishu | Mission change, air and ground attacks |
| 4 3 and 4 October       | Oct 1993             | Mogadishu | The battle, both sides and residents   |
| 5 Withdrawal            | Oct 1993 to 1995     | Mogadishu | Departure, warehouses looted           |

Chapters 1 and 2 are Part 1; 3 to 5 are Part 2.

## What Part 2 requires

- A second map, Mogadishu. Landsat scenes exist for 17 August and 20 October
  1993, among others. 30 m pixels will not show streets clearly or any building.
- Positions of the raid, crash sites and UN bases from a source with
  coordinates. The history only gives relative distances.
- Helicopter models. FlightGear has a UH-60 (not yet inspected for quality or
  licence). No AH-6, C-5 or C-141 model has been found.
- Sources beyond one US history, especially Somali and UN accounts.
- Violence shown only as sourced, with civilians distinct from armed groups.

## Order of work

1. Distribution from Baidoa airstrip (chapters 1 and 2).
2. Looting and armed groups in Baidoa.
3. Mogadishu map and chapter structure.
4. Chapter 4.

## Progress

- Phase 0 (fact base): Baidoa and the Air Force history done; gaps in
  `data/gaps.json`.
- Phase 1 (map): done for Baidoa.
- Phase 2 (aircraft): done as a labelled reconstruction.
- Part 2: events and figures added to the timeline; nothing drawn yet.
- Order of work step 1 (Baidoa distribution): done as a labelled reconstruction.
- Step 2, looting and armed groups in Baidoa: done.
- Step 3, the Mogadishu map: done (places only). Chapters are shown as two parts.
- Step 4, 3 and 4 October 1993: done as key moments.
- Published to GitHub and GitHub Pages on 26 November 2026.
- Next: not yet decided. Candidates: teacher review, a real graphics card check,
  reading the unread official histories.

## Changes from the first draft

- No player or coordinator role; no levers.
- Three.js with an orthographic camera replaces PixiJS, so real elevation and
  imagery render directly.
- No elevation exaggeration, buildings or vehicles unless sourced.
- Onward movement by truck convoy is confirmed by contemporary reporting.

---

## Original draft (superseded where it differs)

Status: proposed, awaiting decisions. Nothing built.

### Goal

Teach students how aid reaches people in a crisis: airlift, onward distribution,
and how insecurity disrupts it. A browser game with an isometric map in the
spirit of Desert Strike (own name and art), as accurate as the sources allow.

### Recommended setting

Somalia, Operation Provide Relief, August 1992 to February 1993: C-130s flying
from Mombasa to inland airstrips (Baidoa, Bardera, Belet Huen, Oddur).

### Corrections to the brief

1. "Third world" is dated. Use "crisis-affected" or "low-income" countries.
2. Airlift is the expensive exception; most food aid goes by sea and road. The
   game opens with a comparison so students do not learn the opposite.
3. Violence: model armed groups (looting, checkpoints, ambushes, firing near
   airstrips) separately from civilian crowds (surges, grabbing when supply is
   scarce or unpredictable). Civilians are not shooters.
4. Black Hawk Down depicts an October 1993 combat raid, a later mission. It is
   not a model for aid distribution.
5. Helicopters: the 1992 airlift was fixed-wing and onward movement was mainly
   by road (to be confirmed in phase 0). Helicopters appear only where sources
   support them, e.g. the intervention from December 1992. A helicopter-led
   relief scenario (Pakistan earthquake, 2005) can follow as a second campaign.

### Play

The player is the relief coordinator and does not shoot.

- Strategic map: schedule flights; manage aircraft, fuel, cargo mix, airstrips.
- Local map: fly in, offload, store, truck to feeding centres.
- Insecurity: choose routes and timing, negotiate access, arrange escorts,
  suspend or resume operations.
- Outcome: people reached, food delivered, lost and diverted, staff safety, cost.
- Debrief: your result beside the historical record, with sources.

### What "accurate" means here

- Every real-world number and event lives in a data file with source, date and
  confidence (confirmed, disputed, assumption). CI fails if a source is missing.
- Disputed figures are shown as ranges. Published airlift totals found so far
  (23,000 to 48,000 tons) disagree.
- Simplifications (compressed time and distance) are listed in the game.

### Technical design

- TypeScript, Vite, PixiJS (isometric 2D), static site on GitHub Pages.
- Simulation: pure, immutable, seeded and deterministic; rendering separate.
- Map pipeline at build time: elevation (SRTM), OpenStreetMap roads and
  airfields, OCHA boundaries. Check each licence. Modern data differs from 1992,
  so roads and strips are checked against period sources.
- Vitest, Playwright, Biome, Conventional Commits, CI with secret scanning.

### Phases

| #   | Deliverable                                               | Done when                                   |
| --- | --------------------------------------------------------- | ------------------------------------------- |
| 0   | Fact base: airstrips, aircraft, tonnage, actors, timeline | Each entry sourced; gaps listed             |
| 1   | Map: real geography rendered isometrically                | Airstrip positions tested against data      |
| 2   | Airlift loop: C-130 flights and offloading                | Playable; throughput matches sourced ranges |
| 3   | Distribution: warehouses, trucks, feeding centres         | Food traceable from Mombasa to people       |
| 4   | Insecurity: armed groups and crowds                       | Seeded scenarios tested; non-graphic        |
| 5   | Teaching: briefings, debrief, teacher notes               | A teacher can run one lesson                |
| 6   | Accessibility, performance, review, release               | Subject and teacher review addressed        |

First playable: end of phase 3.

### Risks

- Period data may be thin: label assumptions, do not invent.
- Sensitive subject: have it reviewed, ideally including Somali perspectives.
- Scope: one campaign and two airstrips (Baidoa first) before expanding.

### Open decisions

1. Student age range (assumed 13 to 18).
2. Setting: Somalia 1992 (recommended) or helicopter-led Pakistan 2005.
3. Player role: unarmed coordinator (recommended) or armed escort.
4. View: isometric (recommended) or flat top-down.

### Sources found so far (search summaries, originals still to be read)

- USAF history: https://www.dafhistory.af.mil/Portals/16/documents/Airmen-at-War/Haulman-USAFSomalia1992-1995.pdf
- AMC history: https://www.amc.af.mil/Portals/12/documents/AFD-131018-041.pdf
- CS Monitor, looting, Sept 1992: https://www.csmonitor.com/1992/0902/02081.html
- HRW World Report 1993: https://www.hrw.org/reports/1993/WR93/Afw-08.htm
- WFP on airdrops: https://wfpusa.org/news/how-do-humanitarian-airdrops-work-when-do-we-use-them/
