(async () => {
  const m = await import('/src/lib/hometown/tiles.js');
  const g = await m.loadHometownGround();
  const ctx = g.canvas.getContext('2d');
  const d = ctx.getImageData(0, 0, g.canvas.width, g.canvas.height).data;
  let green = 0;
  let total = 0;
  const samples = [];
  for (let i = 0; i < d.length; i += 4 * 101) {
    total++;
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    if (total % 400 === 0) samples.push([r, gg, b]);
    if (gg - (r + b) / 2 > 10 && gg > 60) green++;
  }
  return JSON.stringify({ w: g.canvas.width, h: g.canvas.height, greenPct: Math.round((green / total) * 100), samples });
})()