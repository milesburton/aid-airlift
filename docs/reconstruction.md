# Reconstruction: flights, distribution and incidents

No flight log, truck record or site plan for Baidoa has been found. Every aircraft
and truck movement and every site in the app is a reconstruction. Showing it was agreed on 25 November 2026, on condition that it
is labelled.

## Rate and load by date

- No Baidoa flight is shown before 28 August 1992.
- Operation Provide Relief ended on 28 February 1993. Later flights are not reconstructed.

| From       | To         | Flights a day | Tonnes each | Basis        |
| ---------- | ---------- | ------------- | ----------- | ------------ |
| 1992-08-28 | 1992-11-11 | 4             | 10.5        | assumed      |
| 1992-11-12 | 1992-11-12 | 1             | 9           | reported     |
| 1992-11-13 | 1992-11-22 | 1             | 9           | extrapolated |
| 1992-11-23 | 1992-11-25 | 0             | 9           | extrapolated |
| 1992-11-26 | 1992-12-09 | 1             | 9           | extrapolated |
| 1992-12-10 | 1992-12-11 | 0             | 9           | reported     |
| 1992-12-12 | 1992-12-12 | 1             | 9           | assumed      |
| 1992-12-13 | 1992-12-15 | 0             | 9           | reported     |
| 1992-12-16 | 1993-02-28 | 4             | 10.5        | assumed      |

### Reasons

- **From 1992-08-28:** No figure for Baidoa. Four a day is the midpoint of the reported range of one to seven, and about the airlift-wide average of 16 missions a day shared among four inland airfields. The load is the airlift-wide average (25,534 t over 2,440 missions). The start date is that of the first reported C-130 landing in Somalia, at Belet Huen; the first Baidoa landing is not known.
- **From 1992-11-12:** Flights into Baidoa reported cut to one a day, with loads of at most 9 t.
- **From 1992-11-13:** The rate reported on 12 November is carried forward.
- **From 1992-11-23:** The inland airlift was reported all but suspended; no Baidoa figure.
- **From 1992-11-26:** The rate reported on 12 November is carried forward.
- **From 1992-12-10:** The ICRC suspended its Baidoa flights. Applying this to all flights is an assumption.
- **From 1992-12-12:** A reporter saw a civilian charter Hercules unloading at Baidoa in an article of 13 December. The day and load are assumed.
- **From 1992-12-13:** The US Air Force was reported to have stopped flying in food.
- **From 1992-12-16:** No figure for Baidoa. Four a day is the midpoint of the reported range of one to seven, and about the airlift-wide average of 16 missions a day shared among four inland airfields. Resumption on 16 December is assumed from the arrival of troops. The load is the airlift-wide average (25,534 t over 2,440 missions).

## Movement assumptions

| Item                | Assumption                                                                                         | Why                                                                                                                           |
| ------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Arrival times       | Spread evenly from 07:00, all in daylight                                                          | No flight log found.                                                                                                          |
| Direction           | Arrive from the south-west, land towards the north-east, leave towards the south-west              | Mombasa lies to the south-west. Wind and actual procedure are unknown.                                                        |
| Approach and speeds | 3 degree approach from 5 km; about 67 m/s over the threshold; 8 m/s taxiing; lift-off about 65 m/s | Representative values for a loaded turboprop transport, not taken from a flight record.                                       |
| Parking             | The mapped apron nearest the airfield reference point                                              | The apron used in 1992 is not recorded.                                                                                       |
| Time on the ground  | 20 minutes unloading with engines running                                                          | Engines kept running is reported (note 5 of the Air Force history); the duration is assumed.                                  |
| Aircraft            | One C-130 model in unmarked grey                                                                   | Variants, serial numbers and paint schemes that visited Baidoa are not known. Some flights were by civilian charter Hercules. |

The numbers behind the movement are in `PROFILE` in
[src/flightpath.ts](../src/flightpath.ts): a 3° approach starting 5 km out,
touchdown 150 m along the runway, 1,400 m landing and take-off runs, a climb to
500 m by 7 km, 20 s for a half turn on the ground and 20 minutes unloading. One
visit lasts about half an hour.

## Distribution from the airstrip

Each flight's load is split into truckloads, driven to a warehouse in town and on
to a kitchen or a village. Every unloaded tonne is always in exactly one place;
a test checks this.

| Item           | Assumption                                                                          | Why                                                                                                                             |
| -------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Chain          | Airstrip to one warehouse in town, then to a kitchen or a village                   | Trucking from Baidoa to villages, and from a warehouse to an orphanage, are reported. A single warehouse is a simplification.   |
| Warehouse site | The mapped town point                                                               | Warehouse locations in 1992 are not recorded here.                                                                              |
| Kitchens       | 12 sites spread along roads within 1.2 km of the town point                         | 12 kitchens were reported on 12 June 1992. Their positions, and whether the number held later, are unknown.                     |
| Villages       | 6 present-day villages within the map area                                          | Present-day names and positions. Which villages received food, and many more distant ones, are not shown.                       |
| Shares         | Truckloads alternate between kitchens and villages                                  | No split is recorded. Villages receive nothing from 10 to 15 December, when supplies to surrounding areas were reported halted. |
| Routes         | Shortest route on present-day OpenStreetMap roads                                   | Roads used in 1992 are not recorded. Straight links join the apron and sites to the nearest road.                               |
| Trucks         | 5 t each, 20 km/h, 15 minutes to load, 2 minutes apart, 15 minutes at the warehouse | Representative values. No fleet record found. Escorts are not shown.                                                            |
| Losses         | Shown separately as a range                                                         | See Losses below.                                                                                                               |
| Stock          | Each day starts empty                                                               | Stores carried between days are unknown.                                                                                        |

| Setting                     | Value                       |
| --------------------------- | --------------------------- |
| Kitchens                    | 12, within 1200 m           |
| Villages                    | 6                           |
| Truck load                  | 5 t                         |
| Speed                       | 20 km/h                     |
| Loading, headway, warehouse | 15, 2, 15 minutes           |
| Ration                      | 0.454 kg per person per day |
| Villages halted             | 1992-12-10 to 1992-12-15    |

The ration is the reported 30 lb a month. "People fed for one day" treats all
cargo as dry food, which overstates it: flights also carried medicine and water.

Sites are chosen from the present-day road network: kitchens and villages are
spread as far apart as possible. Routes are the shortest by road
([src/routes.ts](../src/routes.ts), [src/sites.ts](../src/sites.ts)).

## Armed incidents

Only incidents reported for Baidoa on a date are shown. Where a site is not
recorded, the map draws a dashed **area**, not a point. Armed groups use their own
symbol; civilians appear only as kitchen sites, and no civilian is shown taking or
using force, because no report read for Baidoa describes it.

| Incident                                        | Reported                                                                                                                                                                                                                                                   | Assumed                                                                                                                                                                                                                                                                           |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Convoy ambushed (`convoy-ambush`)               | About thirty CARE trucks were ambushed on the outskirts of Baidoa one evening and at least eight food trucks were taken. A journalist was told the attackers were General Aideed's fighters. A narrative dates a convoy attack near Baidoa to 12 November. | Approach by the road from the south-east (towards Mogadishu), the convoy first shown 6 km out, the ambush 3 km out, the time of 18:00, which trucks are taken, where they go, the number of gunmen shown, speeds and spacing. It is assumed that the two accounts are one attack. |
| Armed men at the airstrip (`racket`)            | Armed men charged a daily landing fee at the Baidoa airstrip.                                                                                                                                                                                              | Where they stood, how many there were and their movements.                                                                                                                                                                                                                        |
| Fighting between armed factions (`gunfight`)    | At least 22 casualties in one gunfight between factions, and a fight for control of a Red Cross food warehouse.                                                                                                                                            | The site, the shape of the fighting, the numbers shown and the time of day. The area is drawn around the town point.                                                                                                                                                              |
| Warehouse looted (`flights-suspended`)          | The Red Cross warehouse was looted and flights over Baidoa were suspended.                                                                                                                                                                                 | The warehouse's position, the numbers shown and the time of day.                                                                                                                                                                                                                  |
| Aid agencies under attack (`agencies-besieged`) | Six of seven aid agencies were looted within a week and about 60 people died in clan fighting.                                                                                                                                                             | Sites, numbers shown and timing. The week's attacks are shown as one scene over the town.                                                                                                                                                                                         |

| Convoy setting       | Value                    |
| -------------------- | ------------------------ |
| Trucks, taken        | 30, 8                    |
| First shown, ambush  | 6000 m, 3000 m from town |
| Spacing, speed, halt | 60 m, 20 km/h, 4 minutes |

The number of gunmen symbols is not a count of people. Casualties are given in
text only. The positions and movement of the symbols are made by rule in
[src/incidents.ts](../src/incidents.ts), with no randomness.

## Losses

Loss range: **30% to 80%**, applied from 1992-08-28 to 1992-12-15.

Two reports that disagree, neither about Baidoa alone. The Red Cross counted 65,000 to 70,000 t consumed as intended out of about 100,000 t shipped, leaving 30 to 35% unaccounted for. A French newspaper attributed to the UN a loss of 70 to 80% to armed militias. The dates the range is applied to are assumed.

No loss figure was found for this date. Losses are unknown, not zero. The map does not choose particular trucks to lose: the range is
applied to the totals, so that no attack is invented.

## What this does not model

- Holding, go-arounds, diversions, refused landings or ground fire.
- Checkpoints or escorts, or attacks beyond those listed.
- Which loads were lost, or civilian crowds.
- Stores carried from one day to the next.
- Wind, weather, runway condition or damage.
- More than one aircraft on the ground at once.
- Different C-130 variants, or civilian charter paint.
- Smooth taxi curves: the aircraft turns on the spot.

## Checking it

Arrivals are spread from 07:00 across nine hours. With the rates above, no two
visits overlap. If a rate is raised, check that this still holds.

## Changing it

Edit [data/reconstruction.json](../data/reconstruction.json), update the table
above and run `npm run check`; a test fails if the table and data disagree.
