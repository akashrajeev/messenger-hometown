// Overpass API fetcher: building footprints + road centerlines for a bbox,
// projected to local meters (equirectangular at the bbox center latitude).
// Usage: node tools/fetch-osm.mjs <south> <west> <north> <east> <out.json>
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const [south, west, north, east, out] = process.argv.slice(2);
const bbox = `${south},${west},${north},${east}`;
const query = `[out:json][timeout:90];
(
  way["building"](${bbox});
  way["highway"](${bbox});
);
out geom;`;

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://overpass.osm.ch/api/interpreter',
  'https://overpass.osm.jp/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
let j = null;
for (const ep of ENDPOINTS) {
  for (let attempt = 0; attempt < 3 && !j; attempt++) {
    try {
      const r = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query),
      });
      if (!r.ok) { console.error('overpass', ep, r.status); continue; }
      j = await r.json();
    } catch (e) { console.error('overpass', ep, String(e).slice(0, 80)); }
    if (!j) await new Promise((res) => setTimeout(res, 5000));
  }
  if (j) break;
}
if (!j) { console.error('all overpass endpoints failed'); process.exit(1); }

// local meter projection
const lat0 = ((+south + +north) / 2) * (Math.PI / 180);
const K = 111320 * Math.cos(lat0); // meters per degree lon
const KY = 110540; // meters per degree lat
const px = (lon) => (lon - +west) * K;
const py = (lat) => (+north - lat) * KY; // y down = south

const buildings = [];
const roads = [];
for (const el of j.elements) {
  if (!el.geometry) continue;
  if (el.tags?.building) {
    const ring = el.geometry.map((g) => [px(g.lon), py(g.lat)]);
    if (ring.length < 4) continue;
    const h = parseFloat(el.tags.height || '') ||
      (parseFloat(el.tags['building:levels'] || '') * 3.2 || 6);
    buildings.push({ ring, height: Math.min(h, 60), kind: el.tags.building });
  } else if (el.tags?.highway) {
    const path = el.geometry.map((g) => [px(g.lon), py(g.lat)]);
    roads.push({ path, width: { primary: 9, secondary: 7, tertiary: 6, residential: 5, service: 3.5, track: 3, footway: 2, pedestrian: 4 }[el.tags.highway] || 4, kind: el.tags.highway });
  }
}
const data = { bbox: [+south, +west, +north, +east], buildings, roads, centers: { lat0, K, KY } };
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(data));
console.log(`buildings: ${buildings.length} roads: ${roads.length} -> ${out}`);