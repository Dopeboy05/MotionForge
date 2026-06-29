# MotionForge — Agent Instructions

MotionForge is a production-grade programmatic video generation framework for Node.js.
It renders video entirely on the CPU using a custom RGBA pixel buffer — no Chromium, no
canvas, no native dependencies beyond ffmpeg for encoding.

## 5 Most Common Tasks

### 1. Render a simple video
```typescript
import { Composition } from 'motionforge';
import { Renderer } from 'motionforge';

const comp = new Composition({ width: 1920, height: 1080, fps: 30, duration: 10 });
comp.addLayer({
  id: 'bg',
  render: (fb, ctx) => fb.clear({ r: 0, g: 0, b: 0, a: 255 }),
});
await new Renderer().render(comp, { output: './video.mp4' });
```

### 2. Animate with easing
```typescript
comp.addLayer({
  id: 'circle',
  render: (fb, ctx) => {
    const x = ctx.interpolate(ctx.progress, [0, 1], [0, 1920], { easing: 'easeInOutCubic' });
    fb.fillCircle(x, 540, 50, { r: 255, g: 0, b: 0, a: 255 });
  },
});
```

### 3. Use spring physics
```typescript
comp.addLayer({
  id: 'bounce',
  render: (fb, ctx) => {
    const scale = ctx.spring({ stiffness: 180, damping: 12 });
    const radius = scale * 100;
    fb.fillCircle(960, 540, radius, { r: 0, g: 200, b: 255, a: 255 });
  },
});
```

### 4. Draw text
```typescript
comp.addLayer({
  id: 'title',
  render: async (fb, ctx) => {
    await fb.drawText('Hello World', 960, 540, {
      font: './fonts/Inter.ttf',
      size: 48,
      color: { r: 255, g: 255, b: 255, a: 255 },
      align: 'center',
    });
  },
});
```

### 5. Generate layers with AI
```typescript
import { AIComposer } from 'motionforge';
const ai = new AIComposer({ apiKey: process.env.ANTHROPIC_API_KEY });
const layer = await ai.generateLayer('A spinning red square that fades out');
comp.addLayer(layer);
```

## Rendering is slow?
- Reduce resolution: `new Composition({ width: 1280, height: 720, ... })`
- Use `preview: true` in render options for fast preview
- Use `scale: 0.5` to render at half resolution
- Enable `cache: true` on layers with static content
- Reduce `fps` to 24 for fewer frames

## Text looks wrong?
- Load a .ttf or .otf font file: `{ font: './fonts/MyFont.ttf' }`
- Use system fonts: `/usr/share/fonts/truetype/freefont/FreeSansBold.ttf`
- Font must be loaded before first use
- Set `size` in pixels (CSS-like)

## Supported Drawing Primitives
setPixel, getPixel, clear, fillRect, drawRect, drawLine, drawCircle, fillCircle,
drawEllipse, fillEllipse, drawPolygon, fillPolygon, drawRoundedRect, fillRoundedRect,
drawBezier, blitImage, blitImageRegion, alphaComposite, drawText, applyFilter,
toPngBuffer, toJpegBuffer, resize, clone, diff
