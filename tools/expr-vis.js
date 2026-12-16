(async () => {
  const { events$1 } = await import('/src/lib/chunks/app-core.js');
  events$1.emit('switch_to_present_scene');
  for (let i = 0; i < 90; i++) {
    if (window.__hometown) break;
    await new Promise((r) => setTimeout(r, 2000));
  }
  await new Promise((r) => setTimeout(r, 6000));
  const ctrl = window.__ctrl;
  const cam = ctrl.planetScene && ctrl.planetScene.camera;
  const g = ctrl.currentScene.getObjectByName('HometownBuildings');
  if (!cam || !g) return JSON.stringify({ cam: !!cam, g: !!g });
  cam.updateMatrixWorld(true);
  const vis = [];
  for (const c of g.children.slice(0, 40)) {
    const v = c.position.clone().project(cam);
    vis.push([Math.round(v.x * 100) / 100, Math.round(v.y * 100) / 100, Math.round(v.z * 100) / 100]);
  }
  return JSON.stringify({
    camPos: cam.position.toArray().map((v) => Math.round(v)),
    inFront: vis.filter((p) => p[2] > 0 && p[2] < 1 && Math.abs(p[0]) < 1 && Math.abs(p[1]) < 1).length,
    sample: vis.slice(0, 12),
  });
})()