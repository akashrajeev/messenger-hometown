// Coconut palms: stylized instanced palms scattered onto satellite-green pixels of
// the hometown ortho, seated on the true terrain. Kerala's signature tree.
import {
  BufferGeometry,
  BoxGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from '../chunks/vendor-three-core.js';

const FRONDS = 7;

function mergeInto(list) {
  const pos = [];
  const norm = [];
  for (const { geo, matrix } of list) {
    const g = geo.clone().applyMatrix4(matrix);
    pos.push(...g.attributes.position.array);
    norm.push(...g.attributes.normal.array);
    g.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new Float32BufferAttribute(norm, 3));
  return out;
}

// tapered trunk tube (the bundle ships no CylinderGeometry)
function trunkGeometry(rTop = 0.07, rBottom = 0.14, h = 2.6, seg = 5) {
  const pos = [];
  const idx = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pos.push(Math.cos(a) * rBottom, 0, Math.sin(a) * rBottom);
    pos.push(Math.cos(a) * rTop, h, Math.sin(a) * rTop);
  }
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    idx.push(i * 2, j * 2, j * 2 + 1, i * 2, j * 2 + 1, i * 2 + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function crownGeometry() {
  const list = [];
  const frond = new BoxGeometry(0.16, 0.05, 1.3);
  frond.translate(0, 0, 0.65); // extend outward from the crown center
  for (let k = 0; k < FRONDS; k++) {
    const angle = (k / FRONDS) * Math.PI * 2;
    const m = new Matrix4().makeRotationY(angle);
    m.multiply(new Matrix4().makeRotationX(-0.45)); // droop outward-down
    list.push({ geo: frond, matrix: m });
  }
  const merged = mergeInto(list);
  frond.dispose();
  return merged;
}

// greenness of an ortho pixel: vegetation vs pale roads/roofs
function makeGreenSampler(ctx, w, h) {
  const d = ctx.getImageData(0, 0, w, h).data;
  return (px, py) => {
    const i = (py * w + px) * 4;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    return g - (r + b) / 2 > 10 && g > 60;
  };
}

export function applyPalms(ground, heightAt, maxPalms = 220, extraPoints = []) {
  const { canvas, meta } = ground;
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const isGreen = makeGreenSampler(ctx, w, h);
  const MTU = 0.5;
  // meters -> canvas px (canvas covers meta.gwWest..gwEast etc.)
  const mPerPxX = meta.gwW / w;
  const mPerPxY = meta.gwH / h;
  const toPx = (xm, zm) => [
    Math.floor((xm - meta.gwWest) / mPerPxX),
    Math.floor((meta.gwNorth - zm) / mPerPxY),
  ];

  const placed = [];
  const taken = new Set();
  const cell = 3; // meters between palm candidates
  for (const [xm, zm] of extraPoints) {
    const key = `${Math.floor(xm / cell)}:${Math.floor(zm / cell)}`;
    if (taken.has(key)) continue;
    taken.add(key);
    placed.push([xm, zm]);
  }
  let attempts = 0;
  while (placed.length < maxPalms && attempts < 6000) {
    attempts++;
    const xm = (Math.random() * 2 - 1) * 55; // +-55m window
    const zm = (Math.random() * 2 - 1) * 55;
    if ((xm / 33) ** 2 + (zm / 38) ** 2 > 0.85) continue; // stay on the planet cap
    const key = `${Math.floor(xm / cell)}:${Math.floor(zm / cell)}`;
    if (taken.has(key)) continue;
    const [px, py] = toPx(xm, zm);
    if (px < 0 || py < 0 || px >= w || py >= h) continue;
    if (!isGreen(px, py)) continue;
    taken.add(key);
    placed.push([xm, zm]);
  }

  const n = placed.length;
  const trunks = new InstancedMesh(
    trunkGeometry(),
    new MeshStandardMaterial({ color: 0x7a6248, roughness: 1 }),
    n,
  );
  const crowns = new InstancedMesh(
    crownGeometry(),
    new MeshStandardMaterial({ color: 0x2e7d32, roughness: 1 }),
    n,
  );
  trunks.name = 'HometownPalmsTrunks';
  crowns.name = 'HometownPalmsCrowns';
  trunks.castShadow = true;
  trunks.frustumCulled = false;
  crowns.frustumCulled = false;
  const q = new Quaternion();
  const s = new Vector3();
  const p = new Vector3();
  const up = new Vector3(0, 1, 0);
  placed.forEach(([xm, zm], i) => {
    const x = xm * MTU, z = zm * MTU;
    const y = heightAt(x, z);
    const scale = 1.1 + Math.random() * 0.6;
    q.setFromAxisAngle(up, Math.random() * Math.PI * 2);
    p.set(x, y - 0.15, z);
    s.set(scale, scale, scale);
    const m = new Matrix4().compose(p, q, s);
    trunks.setMatrixAt(i, m);
    crowns.setMatrixAt(i, new Matrix4().compose(
      p.clone().add(new Vector3(0, 2.55 * scale, 0)),
      q,
      s,
    ));
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  return { trunks, crowns, count: n };
}