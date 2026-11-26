# Third-party material

| Material                                  | In                           | Licence or terms                                                         | Credit                                                                                                                                                                                |
| ----------------------------------------- | ---------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C-130 model and textures (modified paint) | `public/models/c130/`        | GNU GPL 2.0, full text alongside                                         | Emmanuel Baranger, Didier Fabert, FlightGear FGAddon revision 21802                                                                                                                   |
| UH-60 model and textures (unmodified)     | `public/models/uh60/`        | GNU GPL 2.0, full text alongside                                         | Emmanuel Baranger, Detlef Faber, FlightGear FGAddon revision 21802                                                                                                                    |
| Elevation                                 | `public/geo/*/terrain.bin`   | Copernicus DEM licence                                                   | Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved |
| Satellite imagery                         | `public/geo/*/landsat-*.png` | US Government work                                                       | Landsat imagery courtesy of the US Geological Survey, via Microsoft Planetary Computer                                                                                                |
| Map features (extract)                    | `public/geo/*/osm.json`      | [ODbL](https://www.openstreetmap.org/copyright)                          | © OpenStreetMap contributors                                                                                                                                                          |
| Airfield reference point                  | `data/places.json`           | Public domain                                                            | [OurAirports](https://ourairports.com/data/)                                                                                                                                          |
| Facts and figures                         | `data/`                      | Summarised, with citations; source texts are not copied into the project | As listed in `data/sources.json`                                                                                                                                                      |
| Three.js                                  | dependency                   | MIT                                                                      | three.js authors                                                                                                                                                                      |

## How this fits the project licence

The project's own code and documentation are `GPL-2.0-or-later`
([LICENSE](LICENSE)). That licence does not replace the terms above.

- Both aircraft models come with the GPL version 2 text. No "or later" wording
  was found in the files fetched, so treat them, and a distribution that
  includes them, as GPL version 2.
- Three.js (MIT) is compatible and keeps its own notice.
- Elevation, imagery and map data are separate data under their own terms; the
  GPL does not relicense them.

## Before publishing

- Terms above are a summary, not legal advice. Check the Copernicus notice
  against the current licence text.
- Ship each model's `COPYING`, the original C-130 texture and the script that
  modifies it. The layered texture source is in the upstream revision
  (`Models/texture.xcf.gz`).
- Anyone given the built application must be able to get its source.
