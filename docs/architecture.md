# Architecture

A static web page. There is no server and no database: facts and map data are
files in the repository.

```text
public datasets ──npm run geo───▶ public/geo/ ────────┐
FlightGear ──────npm run model──▶ public/models/c130/ ┤
sources read by hand ───────────▶ data/*.json ────────┤
                                                      ▼
                                          main.ts ──▶ map.ts (Three.js)
                                             │
                                             └──────▶ panel.ts (text)
```

## Modules

| File                  | Role                                                   | Pure |
| --------------------- | ------------------------------------------------------ | ---- |
| `src/geo.ts`          | Coordinates, terrain height, runway ends               | yes  |
| `src/facts.ts`        | Types and sourcing rules                               | yes  |
| `src/timeline.ts`     | Date order, image choice, date text                    | yes  |
| `src/schedule.ts`     | Which flights a date has                               | yes  |
| `src/flightpath.ts`   | A visit as legs; position at any second                | yes  |
| `src/routes.ts`       | Road network and shortest routes                       | yes  |
| `src/sites.ts`        | Where the illustrative sites go                        | yes  |
| `src/distribution.ts` | Truckloads and where each tonne is                     | yes  |
| `src/incidents.ts`    | Reported armed incidents as scenes over time           | yes  |
| `src/losses.ts`       | Loss range for a delivery                              | yes  |
| `src/battle.ts`       | Key moments: helicopters, vehicles and areas over time | yes  |
| `src/playback.ts`     | How time and entries advance                           | yes  |
| `src/ac3d.ts`         | Reads the model format                                 | yes  |
| `src/motions.ts`      | Moving-part data                                       | yes  |
| `src/aircraft.ts`     | Builds and animates the model                          | no   |
| `src/map.ts`          | Scene, cameras, layers, labels, close view             | no   |
| `src/panel.ts`        | Side panel HTML; escapes all data text                 | yes  |
| `src/main.ts`         | Loads data, wires controls, runs the clock             | no   |

Logic lives in the pure modules. The few pieces of mutable state (playback
position, camera mode, loaded aircraft) are in `main.ts` and `map.ts`.

## Areas

Two maps are built at start, each in its own element with its own WebGL context.
`timeline.areaFor` chooses which an entry uses; the other is hidden. Flights,
distribution and incidents exist only on Baidoa; the battle only on Mogadishu.

A battle entry plays in units of 100 per key moment; `battle.timeAt` maps those to
the time of day, so quiet hours pass quickly.

## One frame

1. `playback.advance` moves the clock, perhaps to the next entry.
2. `playback.activeVisit` finds the flight in progress.
3. `flightpath.poseAt` gives position, heading, pitch, gear and ramp.
4. `distribution.foodAt` finds every truckload, or on an incident entry
   `incidents.sceneAt` builds the scene.
5. `map.incident`, `map.trucks` and `map.fly` place them on the terrain and draw both views.

## Coordinates

Metres from the centre of the map box: x east, z south, y up. Heights are
relative to the lowest terrain sample.

## Rendering notes

- Orthographic camera at 35.26°, a true isometric projection.
- The terrain mesh has one vertex per height sample (about 937,000 triangles) so
  that the runway and aircraft sit on the ground. If it is slow on weak
  hardware, this is the first thing to reduce.
- The close view is a second render of the same scene into a corner of the
  canvas.
- Imagery is unlit, so its colours are not altered; only the aircraft is lit.
  The light direction is not the real sun.
