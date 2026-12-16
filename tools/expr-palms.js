(async () => {
  const { events$1 } = await import('/src/lib/chunks/app-core.js');
  events$1.emit('switch_to_present_scene');
  for (let i = 0; i < 90; i++) {
    if (window.__hometown) break;
    await new Promise((r) => setTimeout(r, 2000));
  }
  await new Promise((r) => setTimeout(r, 4000));
  const ctrl = window.__ctrl;
  const scene = ctrl.currentScene;
  const t = scene.getObjectByName('HometownPalmsTrunks');
  const c = scene.getObjectByName('HometownPalmsCrowns');
  if (!t) return JSON.stringify({ trunks: false, sceneChildren: scene.children.map((o) => o.name || o.type).slice(0, 20) });
  const arr = t.instanceMatrix.array;
  const ys = [];
  const xs = [];
  for (let i = 0; i < Math.min(6, t.count); i++) {
    ys.push(Math.round(arr[i * 16 + 13] * 10) / 10);
    xs.push(Math.round(arr[i * 16 + 12] * 10) / 10);
  }
  const cam = ctrl.planetScene && ctrl.planetScene.camera;
  return JSON.stringify({
    count: t.count,
    ys,
    xs,
    crownYs: c ? Array.from(c.instanceMatrix.array.slice(13, 4 * 16 + 13)).filter((_, i) => i % 16 === 0).map((v) => Math.round(v * 10) / 10) : null,
    camY: cam ? Math.round(cam.position.y * 10) / 10 : null,
    visible: t.visible,
    parentVisible: t.parent ? t.parent.visible : null,
  });
})()