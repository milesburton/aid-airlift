# Somalia 1992 to 1995: the relief airlift and after

A self-playing, isometric view of Somalia from the 1992 famine relief airlift at
Baidoa to the withdrawal from Mogadishu. It is for teaching adults how aid reaches a crisis and
what obstructs it. The viewer only watches.

**Watch it: <https://milesburton.com/aid-airlift/>** (needs a browser with WebGL)

Real data is shown as it is. Where records are missing, nothing is shown, except
aircraft and vehicle movements, sites, armed incidents and the battle, which are a
**reconstruction** and are labelled as one on screen.

## What it shows

| Layer                                                                 | Nature                           |
| --------------------------------------------------------------------- | -------------------------------- |
| Baidoa and Mogadishu: terrain and satellite imagery from 1992 to 1994 | Real data                        |
| Airstrip outline, from a survey tagged as 1992                        | Real data                        |
| Timeline of dated events from April 1992 to 1995, in two parts        | Sourced, with confidence ratings |
| C-130 arrivals, unloading and departures                              | Reconstruction                   |
| Trucks carrying food to a warehouse, kitchens and villages            | Reconstruction                   |
| Five reported armed incidents at Baidoa                               | Reconstruction, from reports     |
| Food lost, as a range from two conflicting reports                    | Estimate                         |
| Present-day roads (off by default)                                    | Real, but not from 1992          |

| Mogadishu sites of 3 October 1993 | Public coordinates, rated; one disputed |
| Key moments of 3 and 4 October, with Black Hawks and vehicle columns | Reconstruction at reported times |

Not yet built: crowds in Baidoa, other Part 2 events, and aircraft other than the
C-130 and Black Hawk.

## Quick start

Needs Node.js 22.18 or newer and a browser with WebGL.

```sh
npm ci
npm run dev
```

Open the address it prints.

## Documentation

| Document                                 | For                                       |
| ---------------------------------------- | ----------------------------------------- |
| [User guide](docs/user-guide.md)         | Anyone watching or presenting it          |
| [Data and sources](docs/data.md)         | Checking or adding facts and map data     |
| [Reconstruction](docs/reconstruction.md) | What is invented about movements, and why |
| [Aircraft model](docs/aircraft-model.md) | Origin, licence and changes               |
| [Architecture](docs/architecture.md)     | How the code fits together                |
| [Development](docs/development.md)       | Commands, tests and troubleshooting       |
| [Decisions](docs/decisions.md)           | Why it is the way it is                   |
| [Third-party material](THIRD-PARTY.md)   | Licences and credits                      |
| [Changelog](CHANGELOG.md)                | What changed                              |
| [Plan](PLAN.md)                          | What comes next                           |

## Licence

Copyright (C) 2026 Miles Burton.

This project's own code and documentation are free software: you can
redistribute them and/or modify them under the terms of the GNU General Public
License as published by the Free Software Foundation, either version 2 of the
License, or (at your option) any later version. They are distributed without any
warranty. The full text is in [LICENSE](LICENSE).

The aircraft models, map data and imagery keep their own terms: see
[THIRD-PARTY.md](THIRD-PARTY.md).
