# Messenger — Hometown Edition

A new world built on the rebuilt Messenger engine (see `../messenger-clone` for the 1:1
rebuild of https://messenger.abeto.co that this project forks).

**Goal**: the same delivery-quest game, set in the developer's hometown —
**Chengalai, Taliparamba, Kannur, Kerala, India (12.0364, 75.4835)** — with world geometry
derived from real location data instead of abeto's hand-made island.

## What makes it "hometown"

- **Satellite ground**: Esri World Imagery tiles (zoom 19 — z20 is grey void at this
  latitude) stitched at runtime into a stylized (saturated + posterized) texture and blended
  into the terrain shader on up-facing surfaces only (`src/lib/hometown/tiles.js`,
  `world.js`). The village's baked terrain elements are a single element id, so walls vs
  roofs vs ground are separated by the radial surface normal
  (`dot(wNorm, normalize(wPos - planetCenter))`): vertical = whitewash, sloped = red-oxide
  roof, flat = satellite ortho.
- **Coconut palms**: 220 stylized instanced palms scattered onto satellite-green pixels of
  the ortho plus both sides of every road in the window (`src/lib/hometown/palms.js`).
- **Real streets and houses**: OpenStreetMap building footprints (697) and road
  centerlines (37) for the ±80 m window around home, extracted from the Kerala extract
  with pyrosm (`tools/extract-osm-pbf.py`), extruded into low-poly Kerala-style blocks
  (cream walls, red-oxide roofs) and road ribbons placed on the true terrain via raycast
  against the planet's collision collider.
- **Hometown intro dialogue**: the opening lines are rewritten for Chengalai/Taliparamba
  (`src/lib/chunks/app-npcs.js`, `introTexts`).

## Tooling

- `tools/fetch-tiles.mjs <s> <w> <n> <e> <zoom> <outDir>` — Esri World Imagery tile dump.
- `tools/extract-osm-pbf.py <pbf> <s> <w> <n> <e> <out.json>` — OSM vectors → osm.json
  (local meters, equirectangular), same schema as the Overpass fetcher.
- `tools/fetch-osm.mjs` — Overpass API variant (kept as backup; public mirrors were flaky).
- `tools/probe-sequence.mjs` / `eval.mjs` / `expr-*.js` — headless CDP verification.

## Run it

```bash
npm install
npm run dev
```

## Live deployment

**https://akashrajeev.github.io/messenger-hometown/** — free GitHub Pages hosting.
Same pipeline as the clone: `.github/workflows/deploy.yml` builds `dist/` on every push to
`main` and deploys it via `actions/deploy-pages`. Subpath-safe (`base: './'` + `relativePath`
derived from `location.pathname`), verified live with zero console errors.

## Status

- [x] Engine forked from the 1:1 clone
- [x] Satellite ortho ground (z20 tiles, shader blend)
- [x] OSM buildings + roads placed on the planet
- [x] Hometown intro dialogue
- [x] Deploy (GitHub Pages)
- [ ] Quest text rewrite (currently the original delivery stories)