# Aircraft models

## C-130

### Origin

|            |                                                                       |
| ---------- | --------------------------------------------------------------------- |
| Model      | Lockheed C-130, 3D by Emmanuel Baranger, texture by Didier Fabert     |
| Library    | FlightGear FGAddon, `trunk/Aircraft/C130`, revision 21802             |
| Licence    | GNU GPL version 2 (`public/models/c130/COPYING`)                      |
| Fetched by | `npm run model` ([scripts/fetch-model.ts](../scripts/fetch-model.ts)) |

### Detail

- Airframe: 34,210 triangles in 54 named parts.
- Four propellers: about 10,700 triangles drawn (hubs and spinning discs).
- 2048 × 2048 texture.
- Full size: about 40 m span and 30 m long.

It was the most detailed openly licensed C-130 found that could be downloaded
without an account. Higher-polygon models are listed on Sketchfab, including a
scan-based one, but need a sign-in and their licences were not checked at source.

### Changes made

| Change                                               | Reason                                                                                                                                  |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| French roundels, codes and tail numbers painted over | They would be wrong for this operation. Done by copying clean areas of the same texture; the original is kept as `texture-original.png` |
| No US markings or serial numbers added               | Those that visited Baidoa are not recorded                                                                                              |
| Windows drawn dark                                   | The cockpit interior is not loaded                                                                                                      |
| FlightGear-only parts hidden                         | `HDR*` alternates, mid-speed propeller blur, stationary blades                                                                          |

The variant, paint and markings shown are **not** a record of any aircraft that
flew to Baidoa.

### Loading

The AC3D files are read in the browser by [src/ac3d.ts](../src/ac3d.ts) and built
into meshes by [src/aircraft.ts](../src/aircraft.ts). Axes: x towards the tail,
y up, z to the left.

### Moving parts

[src/motions.ts](../src/motions.ts) holds hinge positions and angles converted
from the model's `c130.xml`, whose axes are x aft, y right, z up: a point
(x, y, z) there is (x, z, −y) here.

| State                           | Moves                                                   |
| ------------------------------- | ------------------------------------------------------- |
| Wheels up (climbing above 60 m) | Nose gear swings, main gear lifts, wheel doors close    |
| Ramp open (unloading)           | Both rear cargo doors                                   |
| Always                          | Propellers spin; their speed on screen is not realistic |

Control surfaces, flaps, side doors and wheel rotation are not animated.

## Black Hawk

|         |                                                                                 |
| ------- | ------------------------------------------------------------------------------- |
| Model   | Sikorsky UH-60, by Emmanuel Baranger and Detlef Faber (credit on the texture)   |
| Library | FlightGear FGAddon, `trunk/Aircraft/UH-60`, revision 21802                      |
| Licence | GNU GPL version 2 (`public/models/uh60/COPYING`)                                |
| Detail  | About 32,000 airframe triangles, plus main and tail rotors; about 15 m fuselage |

Used as supplied: the default olive paint has no national markings. It is a
generic UH-60, **not** the MH-60 special operations variant flown in 1993, and
its colour and rotor tips are not a record of those aircraft.

Hidden: alternative glazing, rescue hoist, nose radar, refuelling probe, stub
wings and the rotor blur discs. Doors are closed and the interior is not loaded.
Only the rotors move; their speed on screen is not realistic. A downed aircraft
is shown intact and tilted, which is not what the wrecks looked like.

Rotor hubs are mounted at the positions in the model's own files: main rotor
tilted 3°, tail rotor 69° from horizontal.

No openly licensed model of the AH-6 or MH-6 Little Bird was found.
