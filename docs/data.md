# Data and sources

## Fact base (`data/`)

| File                  | Contents                                                                            |
| --------------------- | ----------------------------------------------------------------------------------- |
| `sources.json`        | Each source, its link, and whether it was `read` or only seen in a `search-summary` |
| `events.json`         | Timeline entries: date, precision, place, summary, confidence, citations            |
| `figures.json`        | Numbers, with every competing value where sources disagree                          |
| `places.json`         | Map markers and the basis for their position                                        |
| `gaps.json`           | What is not known                                                                   |
| `reconstruction.json` | Flight and distribution rules and assumptions ([explained here](reconstruction.md)) |

### Rules, enforced by tests

- Every event, figure and flight period cites a source that exists.
- Nothing is `confirmed` or `reported` on the strength of unread sources alone.
- A disputed figure shows at least two values.
- Flight periods are continuous, without overlaps.

### Adding a fact

1. Add the source to `sources.json` if it is new. Mark it `read` only if the
   text itself was read.
2. Add the entry with a locator (page or note number) in each citation.
3. For `place`, use `airstrip` or `baidoa` for the map, `area` for the whole
   view, or another name for events elsewhere.
4. Run `npm run check`.

### Source notes

- **MSF compilation:** quotes contemporary press reports. Locators give the PDF
  page and the quoted publication. Ratings reflect that these are quotations.
- **Haulman, US Air Force history:** Parts 1 and 2 were supplied as text and have
  not been compared with the PDF. Part 1 gave no Baidoa-only flight figures. Part
  2 is the only source for most events after May 1993 and writes from a US
  military viewpoint. Check these in the original:
  - Part 1 names both "Belen Huen" and "Beladweyne", apparently the same town.
  - The mine attacks of 19 and 22 August 1993: the casualty sentence is garbled,
    so its numbers are not used.
  - Reinforcement flights are dated from 5 October, before the 7 October
    announcement.
  - UN strength is given as about 16,000 and later about 20,000.
  - 59 flights are reported for early 1994 and 59 missions for early 1995.
  - Somali casualties are given only as 500 to 1,500 wounded.
- **Human Rights Watch 1993 and 1994:** the source for UN force abuses, the
  Red Cross count for 12 July and Somali casualty claims. Also reports violations
  by Aideed's forces.
- **Not read:** the UN Commission of Inquiry report (S/1994/653) and the Marine Corps history of Restore Hope. US military and CDC
  sites refused automated download and were not bypassed.

## Map data (`public/geo/<area>/`)

Built by `npm run geo`, or `npm run geo -- mogadishu` for one area. About 30 m a
sample.

| Area        | Box (° E, ° N)         | Size      | Imagery dates                                     |
| ----------- | ---------------------- | --------- | ------------------------------------------------- |
| `baidoa`    | 43.55–43.74, 3.02–3.20 | 704 × 668 | 26 Jan 1992, 19 Dec 1992, 20 Jan 1993             |
| `mogadishu` | 45.27–45.38, 2.00–2.09 | 408 × 334 | 6 Feb 1993, 17 Aug 1993, 20 Oct 1993, 24 Jan 1994 |

| File            | Source                                                                     | Notes                                                                                                                              |
| --------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `terrain.bin`   | Copernicus DEM GLO-30                                                      | 32-bit floats, row by row from the north-west. A surface model surveyed 2011–2015, so it includes buildings and trees of that time |
| `landsat-*.png` | Landsat 4 and 5 TM, Collection 2 Level-2, via Microsoft Planetary Computer | Red, green and blue; the same brightness stretch for every date                                                                    |
| `osm.json`      | OpenStreetMap                                                              | Airfield, town and village points and present-day roads (major roads only for Mogadishu), with retrieval time                      |
| `meta.json`     | Generated                                                                  | Box, size, elevation range and scene identifiers                                                                                   |

Scene choice: the 11 February 1992 Baidoa scene has coloured speckle. Mogadishu
is often cloudy; 17 August 1993 is the clearest, and 20 October 1993 has cloud over
the north-west. Pixels are not retouched.

Rebuilding can change `osm.json`, because OpenStreetMap is edited continuously.
Check that the Baidoa runway is still tagged with its 1992 source.

The maps use a flat local projection (equirectangular), adequate for areas this
small at this latitude.

## Battle (`data/battle.json`)

Key moments with citations, helicopter keyframes, vehicle legs and areas. Times
are minutes from midnight at the start of 3 October 1993.

## Marked places (`data/places.json`)

Each has an area, a rating, a basis shown in the app, citations, and optionally
the date it appears (`from`), the entries that centre on it (`events`) and the
helicopter whose crash must happen before it is labelled (`shownWith`).
Mogadishu battle sites come from Wikipedia and OpenStreetMap, which agree closely
and may share a source. The second crash site is **disputed**: those two put it
about 600 m from the first, the Air Force history about a mile.
