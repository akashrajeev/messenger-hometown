// trigger present-scene switch programmatically and wait for hometown apply
(async () => {
  const { events$1 } = await import('/src/lib/chunks/app-core.js');
  events$1.emit('switch_to_present_scene');
  for (let i = 0; i < 90; i++) {
    if (window.__hometown) break;
    if (window.__ctrl && window.__ctrl.state === 'present' && window.__ctrl.sceneComposers.present) break;
    await new Promise((r) => setTimeout(r, 2000));
  }
  await new Promise((r) => setTimeout(r, 8000));
  return JSON.stringify({
    state: window.__ctrl ? window.__ctrl.state : '?',
    hometown: window.__hometown || null,
    ground: window.__ctrl && window.__ctrl.currentScene ? !!window.__ctrl.currentScene.getObjectByName('HometownGround') : null,
  });
})()