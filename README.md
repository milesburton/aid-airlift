# Baidoa 1992: the relief airlift

An isometric, self-playing view of Baidoa, Somalia, during the 1992 to 1993
famine relief operation, for teaching adults how aid reaches a crisis and what
obstructs it. Built only from real data: what is not known is left out and
listed as unknown.

## What works

- Real terrain, with satellite images taken in January 1992, December 1992 and
  January 1993.
- The airstrip, from a survey tagged as a 1992 US Defense Mapping Agency source.
- A timeline that plays by itself through dated events, each with its sources and
  a confidence rating.

## Not built yet

Aircraft, trucks, food flows, armed groups and crowds. Daily flight and convoy
records have not been found yet; see the gaps listed in the app.

## Run

```sh
npm ci
npm run dev
```

## Rules for facts

Every event and figure in [data/](data/) cites a source. Ratings:

| Rating     | Meaning                                                               |
| ---------- | --------------------------------------------------------------------- |
| confirmed  | A primary study or dataset, or two independent sources that were read |
| reported   | One contemporary or later account that was read                       |
| disputed   | Sources disagree; all values are shown                                |
| unverified | Seen only in a search summary; the original has not been read         |

`npm run check` fails if a rule is broken. `npm run test:e2e` runs the app in a
browser. `npm run geo` rebuilds the map data from the public sources.

## Credits

- Landsat imagery courtesy of the US Geological Survey, via Microsoft Planetary
  Computer.
- Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus
  Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European
  Union and ESA; all rights reserved.
- Map features © OpenStreetMap contributors, available under the
  [ODbL](https://www.openstreetmap.org/copyright). `public/geo/osm.json` is an
  extract under that licence.
- Airfield reference point from [OurAirports](https://ourairports.com/data/).
