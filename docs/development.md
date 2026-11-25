# Development

## Commands

| Command                 | Does                                                        |
| ----------------------- | ----------------------------------------------------------- |
| `npm run dev`           | Local server with reload                                    |
| `npm run build`         | Type check and production build into `dist/`                |
| `npm run preview`       | Serves the build                                            |
| `npm run check`         | Lint, type check, unit tests with coverage                  |
| `npm run format`        | Fixes formatting                                            |
| `npm run test:e2e`      | Builds, then drives the app in headless Chromium            |
| `npm run geo [-- area]` | Rebuilds map data (needs network)                           |
| `npm run model`         | Rebuilds the aircraft model (needs network and ImageMagick) |

First browser test on a machine: `npx playwright install chromium`.

## Testing

- Unit tests (Vitest) cover the pure modules, the fact base, the real runway data,
  the real model file and agreement between the reconstruction data and its
  document.
- The browser test loads the app with software rendering, flies a visit and fails
  on any console error.
- Appearance is checked by eye; there are no screenshot comparisons.

## Conventions

TypeScript in strict mode, functional style, Biome, Conventional Commits
(enforced by a hook), checks before each commit. See `CLAUDE.md`.

## Continuous integration

`.github/workflows/ci.yml` runs the checks, the browser test and a secret scan.
It has never run, because there is no GitHub remote.

## Deployment

The build is static and uses relative paths, so `dist/` can be served from any
web server or GitHub Pages. Deployment is not set up. Read
[THIRD-PARTY.md](../THIRD-PARTY.md) first.

## Troubleshooting

| Symptom                               | Likely cause                                                                       |
| ------------------------------------- | ---------------------------------------------------------------------------------- |
| "The map could not start"             | A file in `public/` is missing, or the map data has no runway centre line or apron |
| Browser test says port 4173 is in use | A preview server is still running                                                  |
| Black or empty map                    | WebGL unavailable                                                                  |
| `npm run geo` fails on OpenStreetMap  | The public Overpass server is busy; wait and retry                                 |
