/**
 * Basic MotionForge example — animated gradient background.
 */
import { Composition } from '../src/Composition.js';
import { Renderer } from '../src/Renderer.js';

const comp = new Composition({
  width: 1280,
  height: 720,
  fps: 30,
  duration: 5,
  backgroundColor: '#000000',
  name: 'Basic Example',
});

// Layer: animated gradient from blue to purple
comp.addLayer({
  id: 'gradient',
  render: (fb, ctx) => {
    for (let y = 0; y < ctx.height; y++) {
      const t = y / ctx.height;
      const r = Math.round(ctx.interpolate(ctx.progress, [0, 1], [30, 100]));
      const g = Math.round(20 + t * 30);
      const b = Math.round(ctx.interpolate(t, [0, 1], [80, 200]));
      for (let x = 0; x < ctx.width; x++) {
        fb.setPixel(x, y, { r, g, b, a: 255 });
      }
    }
  },
});

// Layer: pulsing circle
comp.addLayer({
  id: 'circle',
  render: (fb, ctx) => {
    const radius = ctx.interpolate(
      ctx.progress,
      [0, 0.5, 1],
      [20, 100, 20],
      { easing: 'easeInOutCubic' }
    );
    fb.fillCircle(
      ctx.width / 2,
      ctx.height / 2,
      radius,
      { r: 255, g: 100, b: 50, a: 200 }
    );
  },
});

// Render
const renderer = new Renderer();
renderer.render(comp, {
  output: './output/basic.mp4',
  onProgress: (p) => process.stdout.write(`\r${p.percent}% (${p.fps} fps)`),
}).then(() => console.log('\nDone!'));

export default comp;
