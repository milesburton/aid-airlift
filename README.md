# Baidoa 1992: the relief airlift

A self-playing, isometric view of Baidoa, Somalia, during the 1992 to 1993
famine relief operation. It is for teaching adults how aid reaches a crisis and
what obstructs it. The viewer only watches.

Real data is shown as it is. Where records are missing, nothing is shown, except
aircraft and truck movements, sites and armed incidents, which are a
**reconstruction** and are labelled as one on screen.

## What it shows

| Layer                                                                     | Nature                           |
| ------------------------------------------------------------------------- | -------------------------------- |
| Terrain and satellite imagery (January 1992, December 1992, January 1993) | Real data                        |
| Airstrip outline, from a survey tagged as 1992                            | Real data                        |
| Timeline of dated events from April 1992 to 1995, in two parts            | Sourced, with confidence ratings |
| C-130 arrivals, unloading and departures                                  | Reconstruction                   |
| Trucks carrying food to a warehouse, kitchens and villages                | Reconstruction                   |
| Five reported armed incidents at Baidoa                                   | Reconstruction, from reports     |
| Food lost, as a range from two conflicting reports                        | Estimate                         |
| Present-day roads (off by default)                                        | Real, but not from 1992          |

Not yet built: crowds, helicopters and a Mogadishu map. Part 2 (May 1993 to
1995) appears as text only.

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

The aircraft model, map data and imagery keep their own terms: see
[THIRD-PARTY.md](THIRD-PARTY.md).
