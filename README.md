# MotionForge

> Production-grade programmatic video generation for Node.js — no Chromium required.

MotionForge renders video entirely on the CPU using a custom RGBA pixel buffer backed by `SharedArrayBuffer`. It pipes frames directly to ffmpeg for encoding, avoiding all disk I/O. It runs headlessly on a $5 VPS or a Raspberry Pi.

## Features

- **No browser dependency** — pure CPU rendering, no Chromium/Puppeteer/Canvas
- **React-like API** — layers, composition, per-frame render functions
- **Physics animations** — spring, interpolate with 12+ easings, multi-segment keyframes
- **Full drawing API** — lines, circles, ellipses, polygons, Bézier curves, rounded rects
- **Text rendering** — TrueType/OpenType via opentype.js with scanline rasterization
- **Image filters** — blur, sharpen, grayscale, sepia, invert, brightness, contrast, and more
- **AI integration** — generate layers from natural language with Claude
- **Multiple output formats** — MP4, WebM, GIF, ProRes, PNG sequence
- **Preview server** — live preview while coding with WebSocket hot reload
- **CLI** — render, preview, still, probe commands

## Installation

```bash
npm install motionforge
```

Requires **Node.js ≥ 18** and **ffmpeg** on your PATH.

## Quickstart

```typescript
import { Composition, Renderer } from 'motionforge';

const comp = new Composition({
  width: 1920,
  height: 1080,
  fps: 30,
  duration: 5,
});

comp.addLayer({
  id: 'hello',
  render: async (fb, ctx) => {
    fb.clear({ r: 10, g: 10, b: 30, a: 255 });

    const opacity = Math.round(ctx.interpolate(ctx.progress, [0, 0.3], [0, 255]));
    const y = ctx.interpolate(ctx.spring({ stiffness: 120, damping: 14 }), [0, 1], [100, 0]);

    await fb.drawText('Hello World', ctx.width / 2, ctx.height / 2 + y, {
      font: '/usr/share/fonts/truetype/freefont/FreeSansBold.ttf',
      size: 72,
      color: { r: 255, g: 255, b: 255, a: opacity },
      align: 'center',
    });
  },
});

const renderer = new Renderer();
await renderer.render(comp, {
  output: './hello.mp4',
  onProgress: (p) => console.log(`${p.percent}%`),
});
```

## CLI

```bash
motionforge render   comp.ts --output video.mp4 --codec libx264 --quality 23
motionforge preview  comp.ts --port 3000
motionforge still    comp.ts --frame 60 --output frame.png
motionforge probe    comp.ts
```

## API Reference

### FrameBuffer

| Method | Description |
|---|---|
| `setPixel(x, y, color)` | Set a single pixel |
| `getPixel(x, y)` | Get a pixel color |
| `clear(color)` | Fill entire buffer |
| `fillRect / drawRect` | Solid / outline rectangle |
| `drawLine(x0, y0, x1, y1, color, thickness?)` | Bresenham line |
| `drawCircle / fillCircle` | Midpoint circle |
| `drawEllipse / fillEllipse` | Midpoint ellipse |
| `drawPolygon / fillPolygon` | Polygon outline / scanline fill |
| `drawRoundedRect / fillRoundedRect` | Rounded corners |
| `drawBezier(p0, p1, p2, p3, color, thickness?)` | Cubic Bézier |
| `blitImage(src, x, y, w?, h?, alpha?)` | Composite another buffer |
| `alphaComposite(other, mode)` | Porter-Duff blending |
| `drawText(text, x, y, options)` | TrueType text rendering |
| `applyFilter(filter)` | Per-pixel / kernel filters |
| `toPngBuffer() / toJpegBuffer(q)` | Export to image format |
| `resize(w, h, algorithm)` | Nearest / bilinear / bicubic |
| `clone()` | Deep copy |
| `diff(other)` | Percentage of changed pixels |

### Animation

| Function | Description |
|---|---|
| `ctx.interpolate(value, inputRange, outputRange, options?)` | Multi-segment eased interpolation |
| `ctx.spring(options)` | Physics spring (mass, stiffness, damping) |

**Easings:** linear, easeIn, easeOut, easeInOut, easeInCubic, easeOutCubic, easeInOutCubic, easeInElastic, easeOutElastic, easeInBounce, easeOutBounce, steps(n)

### Blend Modes

normal, multiply, screen, overlay, add, subtract

### Filters

blur, sharpen, grayscale, sepia, invert, brightness, contrast, saturation, hue-rotate, vignette

## Architecture

```
Composition → Layers → FrameBuffer → raw RGBA → ffmpeg stdin → MP4/WebM/GIF
```

No intermediate files. No disk I/O in the hot path. Frames stream directly to the encoder.

## Test Results

```
Test Suites: 5 passed, 5 total
Tests:       158 passed, 158 total
Time:        3.2s
```

## License

MIT
