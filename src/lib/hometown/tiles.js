// Hometown ground texture: stitches Esri World Imagery tiles at runtime into a
// stylized (saturation-boosted, lightly posterized) canvas texture.
import { Texture, LinearFilter, SRGBColorSpace } from '../chunks/vendor-three-core.js';
import { client$1 } from '../chunks/app-core.js';

const TILE = 256;

async function fetchManifest() {
  const r = await fetch(`${client$1.absolutePath}/assets/hometown/tiles20/manifest.json`);
  if (!r.ok) throw new Error('hometown manifest missing');
  return r.json();
}

function stylize(ctx, w, h) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const LEVELS = 6; // posterize per channel for the flat game look
  const step = 255 / (LEVELS - 1);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    // saturation boost away from luminance
    const sat = 1.28;
    d[i] = Math.min(255, lum + (r - lum) * sat);
    d[i + 1] = Math.min(255, lum + (g - lum) * sat);
    d[i + 2] = Math.min(255, lum + (b - lum) * sat);
    // light gamma lift to match the game's bright daylight palette
    d[i] = Math.pow(d[i] / 255, 0.9) * 255;
    d[i + 1] = Math.pow(d[i + 1] / 255, 0.9) * 255;
    d[i + 2] = Math.pow(d[i + 2] / 255, 0.9) * 255;
    // posterize
    d[i] = Math.round(Math.round(d[i] / step) * step);
    d[i + 1] = Math.round(Math.round(d[i + 1] / step) * step);
    d[i + 2] = Math.round(Math.round(d[i + 2] / step) * step);
  }
  ctx.putImageData(img, 0, 0);
}

export async function loadHometownGround() {
  const man = await fetchManifest();
  const nx = man.x1 - man.x0 + 1;
  const ny = man.y1 - man.y0 + 1;
  const canvas = document.createElement('canvas');
  canvas.width = nx * TILE;
  canvas.height = ny * TILE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#3ba99c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const jobs = [];
  for (let x = man.x0; x <= man.x1; x++) {
    for (let y = man.y0; y <= man.y1; y++) {
      jobs.push(
        new Promise((res, rej) => {
          const im = new Image();
          im.onload = () => { ctx.drawImage(im, (x - man.x0) * TILE, (y - man.y0) * TILE, TILE, TILE); res(); };
          im.onerror = rej;
          im.src = `${client$1.absolutePath}/assets/hometown/tiles20/${man.zoom}/${x}/${y}.jpg`;
        }),
      );
    }
  }
  await Promise.all(jobs);
  stylize(ctx, canvas.width, canvas.height);
  const texture = new Texture(canvas);
  texture.needsUpdate = true;
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  // grid extent in meters relative to the home center, for exact UV mapping
  const n = 2 ** man.zoom;
  const lon2deg = (x) => (x / n) * 360 - 180;
  const lat2deg = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  const homeLat = (man.bbox[0] + man.bbox[2]) / 2;
  const homeLon = (man.bbox[1] + man.bbox[3]) / 2;
  const K = 111320 * Math.cos((homeLat * Math.PI) / 180);
  const KY = 110540;
  const gwWest = (lon2deg(man.x0) - homeLon) * K;
  const gwEast = (lon2deg(man.x1 + 1) - homeLon) * K;
  const gwNorth = (lat2deg(man.y0) - homeLat) * KY;
  const gwSouth = (lat2deg(man.y1 + 1) - homeLat) * KY;
  const meta = { gwWest, gwEast, gwNorth, gwSouth, gwW: gwEast - gwWest, gwH: gwNorth - gwSouth };
  return { texture, manifest: man, meta, canvas };
}