# Third-party material

| Material                                  | In                         | Licence or terms                                                         | Credit                                                                                                                                                                                |
| ----------------------------------------- | -------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C-130 model and textures (modified paint) | `public/models/c130/`      | GNU GPL 2.0, full text alongside                                         | Emmanuel Baranger, Didier Fabert, FlightGear FGAddon revision 21802                                                                                                                   |
| Elevation                                 | `public/geo/terrain.bin`   | Copernicus DEM licence                                                   | Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved |
| Satellite imagery                         | `public/geo/landsat-*.png` | US Government work                                                       | Landsat imagery courtesy of the US Geological Survey, via Microsoft Planetary Computer                                                                                                |
| Map features (extract)                    | `public/geo/osm.json`      | [ODbL](https://www.openstreetmap.org/copyright)                          | © OpenStreetMap contributors                                                                                                                                                          |
| Airfield reference point                  | `data/places.json`         | Public domain                                                            | [OurAirports](https://ourairports.com/data/)                                                                                                                                          |
| Facts and figures                         | `data/`                    | Summarised, with citations; source texts are not copied into the project | As listed in `data/sources.json`                                                                                                                                                      |
| Three.js                                  | dependency                 | MIT                                                                      | three.js authors                                                                                                                                                                      |

## Before publishing

- Terms above are a summary, not legal advice. Check the Copernicus notice
  against the current licence text.
- The aircraft model is GPL-2.0. Distribute it with `COPYING`, the original
  texture and the script that modifies it. The layered texture source is in the
  upstream revision (`Models/texture.xcf.gz`). Whether the whole application must
  also be GPL is a question to settle when choosing its licence; GPL-2.0 or later
  for the whole project is the cautious choice.
