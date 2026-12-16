// Esri World Imagery tile fetcher: downloads zoom-z tiles covering a bbox into
// public/assets/hometown/tiles/<z>/<x>/<y>.jpg plus a manifest.
// Stitching happens at runtime (see src/lib/hometown/tiles.js) so no image codec is needed offline.
// Usage: node tools/fetch-tiles.mjs <south> <west> <north> <east> <zoom> <outDir>
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [south, west, north, east, zoomS, outDir] = process.argv.slice(2);
const zoom = +zoomS;
const n = 2 ** zoom;
const lon2x = (lon) => ((lon + 180) / 360) * n;
const lat2y = (lat) => ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
const x0 = Math.floor(lon2x(+west)), x1 = Math.floor(lon2x(+east));
const y0 = Math.floor(lat2y(+north)), y1 = Math.floor(lat2y(+south));
console.log(`tiles ${x1 - x0 + 1}x${y1 - y0 + 1} @z${zoom}`);
const manifest = { zoom, x0, x1, y0, y1, bbox: [+south, +west, +north, +east], tiles: [] };
let ok = 0, fail = 0;
for (let x = x0; x <= x1; x++) {
  for (let y = y0; y <= y1; y++) {
    const url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${x}`;
    const dest = join(outDir, String(zoom), String(x), `${y}.jpg`);
    mkdirSync(join(outDir, String(zoom), String(x)), { recursive: true });
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(String(r.status));
      writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
      manifest.tiles.push([x, y]);
      ok++;
    } catch (e) { fail++; console.log('fail', x, y, e.message); }
  }
}
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest));
console.log(`ok ${ok} fail ${fail}`);