// find the present scene's world scale: biggest mesh bboxes + island footprint
(() => {
  const ctrl = window.__ctrl;
  if (!ctrl) return 'no ctrl';
  const comp = ctrl.sceneComposers[ctrl.state];
  const scene = ctrl.currentScene || (comp && comp.renderPass && comp.renderPass.scene);
  if (!scene) return 'no scene: ' + Object.keys(ctrl).slice(0, 20).join(',');
  const boxes = [];
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    const size = b.getSize(new (o.position.constructor)());
    const vol = size.x * size.y * size.z;
    boxes.push({ n: o.name || o.type, s: [size.x, size.y, size.z].map((v) => Math.round(v)), c: b.getCenter(new (o.position.constructor)()).toArray().map((v) => Math.round(v)), v: Math.round(vol) });
  });
  boxes.sort((a, b) => b.v - a.v);
  return JSON.stringify({ state: ctrl.state, top: boxes.slice(0, 12) });
})()