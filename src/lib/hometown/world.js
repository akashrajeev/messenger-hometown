// Hometown world: blends the Chengalai satellite ortho into the terrain shader and
// adds OSM-extruded buildings + road ribbons placed on the planet surface.
// Ground-only mode if osm.json is missing.
import {
  BufferAttribute,
  BufferGeometry,
  Box3,
  BoxGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  Raycaster,
  Vector2,
  Vector3,
} from '../chunks/vendor-three-core.js';
import { client$1 } from '../chunks/app-core.js';
import { loadHometownGround } from './tiles.js';
import { applyPalms } from './palms.js';

// the ~160m hometown window maps onto the ~80-unit planet footprint
export const METERS_TO_UNITS = 0.5;

const WALL_COLORS = [0xe8e0d0, 0xd9cbb8, 0xc4b49a, 0xe4d6c2];
const ROOF_COLORS = [0x9c4a2f, 0xb0563a, 0x8a3d28, 0x6e4433]; // Kerala red-oxide roofs
const ROAD_COLORS = {
  primary: 0x8f8f8f, secondary: 0x9a9a9a, tertiary: 0xa5a5a5, residential: 0xb0aca4,
  service: 0xb5b1a8, track: 0xb5a58a, footway: 0xc9c4b8, pedestrian: 0xc9c4b8,
};

// ellipsoid surface height above the planet xz center for a given offset (dx, dz)
function surfaceY(bb, dx, dz) {
  const a = (bb.max.x - bb.min.x) / 2;
  const b = (bb.max.y - bb.min.y) / 2;
  const c = (bb.max.z - bb.min.z) / 2;
  const cx = (bb.min.x + bb.max.x) / 2;
  const cy = (bb.min.y + bb.max.y) / 2;
  const cz = (bb.min.z + bb.max.z) / 2;
  const nx = dx / a, nz = dz / c;
  const t = 1 - nx * nx - nz * nz;
  return cy + (t > 0 ? b * Math.sqrt(t) : 0);
}

function planetBounds(mesh) {
  if (typeof mesh.computeBoundingBox === 'function') {
    mesh.computeBoundingBox();
    if (mesh.boundingBox) return mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
  }
  return new Box3().setFromObject(mesh);
}

function buildBuildings(osm, bb, half, heightAt) {
  const group = new Group();
  group.name = 'HometownBuildings';
  let n = 0;
  for (const b of osm.buildings) {
    const xs = b.ring.map((p) => p[0]);
    const ys = b.ring.map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2 - osm.centers.cx;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2 - osm.centers.cy;
    if (Math.abs(cx) > half || Math.abs(cy) > half) continue;
    const w = Math.max(1, (Math.max(...xs) - Math.min(...xs)) * METERS_TO_UNITS);
    const d = Math.max(1, (Math.max(...ys) - Math.min(...ys)) * METERS_TO_UNITS);
    const h = Math.max(0.8, b.height * METERS_TO_UNITS);
    const wx = cx * METERS_TO_UNITS;
    const wz = cy * METERS_TO_UNITS;
    const y = heightAt(wx, wz);
    const wall = new Mesh(
      new BoxGeometry(w, h, d),
      new MeshStandardMaterial({ color: WALL_COLORS[n % WALL_COLORS.length], roughness: 0.9 }),
    );
    wall.position.set(wx, y + h / 2 - 0.3, wz);
    const roof = new Mesh(
      new BoxGeometry(w * 0.92, h * 0.35, d * 0.92),
      new MeshStandardMaterial({ color: ROOF_COLORS[n % ROOF_COLORS.length], roughness: 0.85 }),
    );
    roof.position.set(wx, y + h + h * 0.17 - 0.3, wz);
    group.add(wall, roof);
    n++;
  }
  return group;
}

function buildRoads(osm, bb, half, heightAt) {
  const group = new Group();
  group.name = 'HometownRoads';
  for (const r of osm.roads) {
    for (let i = 0; i < r.path.length - 1; i++) {
      const x0 = (r.path[i][0] - osm.centers.cx) * METERS_TO_UNITS;
      const z0 = (r.path[i][1] - osm.centers.cy) * METERS_TO_UNITS;
      const x1 = (r.path[i + 1][0] - osm.centers.cx) * METERS_TO_UNITS;
      const z1 = (r.path[i + 1][1] - osm.centers.cy) * METERS_TO_UNITS;
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      if (Math.abs((x0 + x1) / 2) > half + len || Math.abs((z0 + z1) / 2) > half + len) continue;
      const w = (r.width * METERS_TO_UNITS) / 2;
      const px = (-dz / len) * w, pz = (dx / len) * w;
      const y = heightAt((x0 + x1) / 2, (z0 + z1) / 2) + 0.12;
      const geo = new BufferGeometry();
      geo.setAttribute(
        'position',
        new BufferAttribute(
          new Float32Array([
            x0 - px, y, z0 - pz,
            x0 + px, y, z0 + pz,
            x1 + px, y, z1 + pz,
            x1 - px, y, z1 - pz,
          ]),
          3,
        ),
      );
      geo.setIndex([0, 1, 2, 2, 3, 0]);
      geo.computeVertexNormals();
      group.add(
        new Mesh(
          geo,
          new MeshStandardMaterial({ color: ROAD_COLORS[r.kind] || 0xa8a49c, roughness: 1, side: DoubleSide }),
        ),
      );
    }
  }
  return group;
}

async function fetchOsm() {
  try {
    const r = await fetch(`${client$1.absolutePath}/assets/hometown/osm.json`);
    if (!r.ok) return null;
    const osm = await r.json();
    if (!osm.bbox || !osm.centers) return null;
    const { K, KY } = osm.centers;
    osm.centers.cx = ((osm.bbox[3] - osm.bbox[1]) / 2) * K;
    osm.centers.cy = ((osm.bbox[2] - osm.bbox[0]) / 2) * KY;
    return osm;
  } catch {
    return null;
  }
}

// blend the ortho into the terrain fragment shader (non-mountain branch)
function patchTerrainMaterial(mat, ground, bb) {
  if (!mat || !mat.isShaderMaterial || mat.uniforms.tHometown) return;
  const m = ground.meta;
  const wu = m.gwW * METERS_TO_UNITS;
  const hu = m.gwH * METERS_TO_UNITS;
  const cx = (bb.min.x + bb.max.x) / 2;
  const cz = (bb.min.z + bb.max.z) / 2;
  const cy = (bb.min.y + bb.max.y) / 2;
  const DEBUG = location.hash.includes('debug');
  mat.uniforms.tHometown = { value: ground.texture };
  // world xz (planet-relative) -> ortho uv, anchored so the home center lands on the texture center
  mat.uniforms.uHometownScale = { value: new Vector2(1 / wu, -1 / hu) };
  mat.uniforms.uHometownOffset = {
    value: new Vector2(-m.gwWest / m.gwW + 0 - cx / wu, 1 - m.gwNorth / m.gwH + 0 - cz * -1 / hu),
  };
  mat.uniforms.uHometownBlend = { value: 1 };
  mat.uniforms.uHometownUp = { value: new Vector3(cx, cy, cz) };
  if (DEBUG) {
    // rainbow-by-elementId: identify what each baked terrain element is
    mat.fragmentShader =
      mat.fragmentShader.replace(
        'uniform sampler2D tNoiseTerrain;',
        'uniform sampler2D tNoiseTerrain;\nuniform sampler2D tHometown;\nuniform vec2 uHometownScale;\nuniform vec2 uHometownOffset;\nuniform float uHometownBlend;',
      )
      .replace(
        /baseColor = applyTerrainColor\(wNorm, wPos, texture2D\(tColors, colorUV\)\.rgb\);/,
        'baseColor = hsv2rgb(vec3(float(vElementId) * 0.17 + 0.05, 0.85, 0.95));',
      )
      .replace(
        /baseColor = texture2D\(tColors, vUv\)\.rgb;\n(\s*\n\s*)\/\/ TODO: add noise to manmade elements\?/,
        (_m, ws) =>
          'baseColor = hsv2rgb(vec3(float(vElementId) * 0.17 + 0.05, 0.85, 0.95));' +
          ws +
          '// TODO: add noise to manmade elements?',
      );
    mat.needsUpdate = true;
    return;
  }
  mat.fragmentShader =
    mat.fragmentShader
      .replace(
        'uniform sampler2D tNoiseTerrain;',
        'uniform sampler2D tNoiseTerrain;\nuniform sampler2D tHometown;\nuniform vec2 uHometownScale;\nuniform vec2 uHometownOffset;\nuniform float uHometownBlend;\nuniform vec3 uHometownUp;',
      )
      .replace(
        /baseColor = texture2D\(tColors, vUv\)\.rgb;\n(\s*\n\s*)\/\/ TODO: add noise to manmade elements\?/,
        (_m, ws) =>
          'float ny = dot(wNorm, normalize(wPos - uHometownUp));\n' +
          'vec3 ortho = texture2D(tHometown, wPos.xz * uHometownScale + uHometownOffset).rgb;\n' +
          'vec3 roof = vec3(0.6, 0.28, 0.18);\n' +
          'vec3 kerala = mix(baseColor, roof, smoothstep(0.45, 0.7, ny));\n' +
          'kerala = mix(kerala, ortho, smoothstep(0.85, 0.95, ny));\n' +
          'baseColor = mix(baseColor, kerala, uHometownBlend);' +
          ws +
          '// TODO: add noise to manmade elements?',
      );
  mat.needsUpdate = true;
}

export async function applyHometownWorld(ctrl) {
  console.log('hometown: apply start');
  const scene = ctrl.currentScene;
  if (!scene || scene.getObjectByName('HometownGround')) return { applied: false };
  const ground = await loadHometownGround();
  console.log('hometown: ground texture ready');
  const holder = new Group();
  holder.name = 'HometownGround';
  let planet = null;
  scene.traverse((o) => {
    if (!planet && /^planet-chunks-LOD-0$/.test(o.name || '')) planet = o;
  });
  if (!planet) return { applied: false, reason: 'no planet mesh' };
  const bb = planetBounds(planet);
  console.log('hometown: planet bb', JSON.stringify(bb));
  const mats = Array.isArray(planet.material) ? planet.material : [planet.material];
  for (const m of mats) patchTerrainMaterial(m, ground, bb);
  const osm = await fetchOsm();
  const half = 80; // +-80m window (osm coords are meters)
  // real terrain height via raycast down onto the planet mesh (ellipsoid is only a fallback)
  scene.updateMatrixWorld(true);
  const ray = new Raycaster();
  const down = new Vector3(0, -1, 0);
  const probe = new Vector3();
  const colliderTarget =
    (planet._collisionPhysics && planet._collisionPhysics._collider) || planet;
  const heightAt = (x, z) => {
    ray.set(probe.set(x, 200, z), down);
    const hits = ray.intersectObject(colliderTarget, false);
    return hits.length ? hits[0].point.y : surfaceY(bb, x, z);
  };
  if (osm) {
    holder.add(buildBuildings(osm, bb, half, heightAt));
    holder.add(buildRoads(osm, bb, half, heightAt));
  }
  const extra = [];
  if (osm) {
    for (const r of osm.roads) {
      for (let i = 0; i < r.path.length; i += 2) {
        const mx = r.path[i][0] - osm.centers.cx;
        const mz = r.path[i][1] - osm.centers.cy;
        if (Math.abs(mx) > 70 || Math.abs(mz) > 70) continue; // stay in the hometown window
        for (const side of [-1, 1]) {
          const o = r.width / 2 + 2.5;
          extra.push([mx + side * o, mz + side * o]);
        }
      }
    }
  }
  const palms = applyPalms(ground, heightAt, 220, extra.slice(0, 80));
  holder.add(palms.trunks, palms.crowns);
  console.log('hometown: palms', palms.count);
  scene.add(holder);
  console.log('hometown: scene updated');
  return { applied: true, osm: !!osm, buildings: osm ? osm.buildings.length : 0 };
}