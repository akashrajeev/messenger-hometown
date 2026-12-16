(async () => {
  const { events$1 } = await import('/src/lib/chunks/app-core.js');
  events$1.emit('switch_to_present_scene');
  for (let i = 0; i < 90; i++) {
    if (window.__hometown) break;
    await new Promise((r) => setTimeout(r, 2000));
  }
  await new Promise((r) => setTimeout(r, 6000));
  const ctrl = window.__ctrl;
  const scene = ctrl.currentScene;
  const g = scene && scene.getObjectByName('HometownBuildings');
  const comp = ctrl.sceneComposers[ctrl.state];
  const cam = comp && comp.renderPass ? comp.renderPass.camera : null;
  const first = g ? g.children.slice(0, 4).map((c) => c.position.toArray().map((v) => Math.round(v))) : null;
  return JSON.stringify({
    state: ctrl.state,
    buildings: g ? g.children.length : null,
    first,
    cam: cam ? cam.position.toArray().map((v) => Math.round(v)) : null,
    holderVisible: g ? g.visible : null,
  });
})()