/**
 * Text animation example — fading title with spring bounce.
 */
import { Composition } from '../src/Composition.js';
import { Renderer } from '../src/Renderer.js';

const comp = new Composition({
  width: 1920,
  height: 1080,
  fps: 30,
  duration: 5,
  backgroundColor: '#0a0a1a',
  name: 'Text Animation',
});

// Background
comp.addLayer({
  id: 'bg',
  render: (fb, ctx) => {
    fb.clear({ r: 10, g: 10, b: 26, a: 255 });
    // Subtle gradient overlay
    for (let y = 0; y < ctx.height; y++) {
      const alpha = Math.round((y / ctx.height) * 40);
      for (let x = 0; x < ctx.width; x++) {
        fb.setPixel(x, y, { r: 20, g: 10, b: 50, a: alpha });
      }
    }
  },
});

// Title text with spring animation
comp.addLayer({
  id: 'title',
  startTime: 0.5,
  render: async (fb, ctx) => {
    const springVal = ctx.spring({ stiffness: 120, damping: 14 });
    const opacity = Math.round(ctx.interpolate(ctx.time - 0.5, [0, 0.8], [0, 255]));
    const yOffset = ctx.interpolate(springVal, [0, 1], [50, 0]);

    if (opacity > 0) {
      await fb.drawText('MotionForge', ctx.width / 2, ctx.height / 2 - 40 + yOffset, {
        font: '/usr/share/fonts/truetype/freefont/FreeSansBold.ttf',
        size: 72,
        color: { r: 255, g: 255, b: 255, a: opacity },
        align: 'center',
      });
    }
  },
});

// Subtitle fades in after title
comp.addLayer({
  id: 'subtitle',
  startTime: 2,
  render: async (fb, ctx) => {
    const opacity = Math.round(ctx.interpolate(ctx.time - 2, [0, 1], [0, 200]));
    if (opacity > 0) {
      await fb.drawText('Programmatic Video Generation', ctx.width / 2, ctx.height / 2 + 60, {
        font: '/usr/share/fonts/truetype/freefont/FreeSansBold.ttf',
        size: 28,
        color: { r: 150, g: 150, b: 200, a: opacity },
        align: 'center',
      });
    }
  },
});

const renderer = new Renderer();
renderer.render(comp, {
  output: './output/text-animation.mp4',
  onProgress: (p) => process.stdout.write(`\r${p.percent}%`),
}).then(() => console.log('\nDone!'));

export default comp;
