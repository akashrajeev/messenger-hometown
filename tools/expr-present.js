// dump present-scene ground-ish meshes: name, world size, material map presence
(() => {
  const ctrl = window.__ctrl;
  if (!ctrl || !ctrl.currentScene) return 'no scene';
  const out = [];
  ctrl.currentScene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    const s = b.getSize(new (o.position.constructor)());
    const vol = s.x * s.y * s.z;
    if (vol < 4) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    out.push({
      n: o.name || o.type,
      s: [s.x, s.y, s.z].map((v) => Math.round(v)),
      c: b.getCenter(new (o.position.constructor)()).toArray().map((v) => Math.round(v)),
      map: mats.map((m) => (m && m.map ? m.map.image?.width || 'tex' : m && m.type)).join('|'),
      parent: o.parent?.name || o.parent?.type,
    });
  });
  out.sort((a, b) => b.s[0] * b.s[1] * b.s[2] - a.s[0] * a.s[1] * a.s[2]);
  return JSON.stringify({ state: ctrl.state, hometown: window.__hometown || null, meshes: out.slice(0, 15) });
})()