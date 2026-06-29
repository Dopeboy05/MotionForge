import { FrameBuffer } from '../src/FrameBuffer.js';
import type { Color, BlendMode } from '../src/types.js';
import { MotionForgeError } from '../src/types.js';

const WHITE: Color = { r: 255, g: 255, b: 255, a: 255 };
const BLACK: Color = { r: 0, g: 0, b: 0, a: 255 };
const RED: Color = { r: 255, g: 0, b: 0, a: 255 };
const GREEN: Color = { r: 0, g: 255, b: 0, a: 255 };
const BLUE: Color = { r: 0, g: 0, b: 255, a: 255 };
const TRANSPARENT: Color = { r: 0, g: 0, b: 0, a: 0 };
const HALF_RED: Color = { r: 255, g: 0, b: 0, a: 128 };

const TEST_FONT = '/usr/share/fonts/truetype/freefont/FreeSansBold.ttf';

// ── Construction ────────────────────────────────────────────────────────

describe('FrameBuffer construction', () => {
  test('creates buffer with correct dimensions', () => {
    const fb = new FrameBuffer(100, 50);
    expect(fb.width).toBe(100);
    expect(fb.height).toBe(50);
    expect(fb.data.length).toBe(100 * 50 * 4);
  });

  test('is backed by SharedArrayBuffer', () => {
    const fb = new FrameBuffer(10, 10);
    expect(fb.buffer).toBeInstanceOf(SharedArrayBuffer);
  });

  test('accepts a pre-allocated SharedArrayBuffer', () => {
    const sab = new SharedArrayBuffer(10 * 10 * 4);
    const fb = new FrameBuffer(10, 10, sab);
    expect(fb.buffer).toBe(sab);
  });

  test('throws on invalid dimensions', () => {
    expect(() => new FrameBuffer(0, 10)).toThrow(MotionForgeError);
    expect(() => new FrameBuffer(10, -1)).toThrow(MotionForgeError);
  });

  test('throws if SharedArrayBuffer is too small', () => {
    const sab = new SharedArrayBuffer(10);
    expect(() => new FrameBuffer(100, 100, sab)).toThrow(MotionForgeError);
  });

  test('initial data is all zeros (transparent black)', () => {
    const fb = new FrameBuffer(5, 5);
    for (let i = 0; i < fb.data.length; i++) {
      expect(fb.data[i]).toBe(0);
    }
  });
});

// ── setPixel / getPixel ─────────────────────────────────────────────────

describe('setPixel / getPixel', () => {
  test('writes and reads back a pixel', () => {
    const fb = new FrameBuffer(10, 10);
    fb.setPixel(5, 3, RED);
    expect(fb.getPixel(5, 3)).toEqual(RED);
  });

  test('out-of-bounds setPixel is silently ignored', () => {
    const fb = new FrameBuffer(10, 10);
    fb.setPixel(-1, 0, RED);
    fb.setPixel(10, 0, RED);
    fb.setPixel(0, -1, RED);
    fb.setPixel(0, 10, RED);
    // No pixels should have been set
    for (let y = 0; y < 10; y++)
      for (let x = 0; x < 10; x++)
        expect(fb.getPixel(x, y)).toEqual(TRANSPARENT);
  });

  test('out-of-bounds getPixel returns transparent black', () => {
    const fb = new FrameBuffer(10, 10);
    expect(fb.getPixel(-1, 0)).toEqual(TRANSPARENT);
    expect(fb.getPixel(10, 0)).toEqual(TRANSPARENT);
    expect(fb.getPixel(0, 10)).toEqual(TRANSPARENT);
  });

  test('setPixel handles fractional coordinates by flooring', () => {
    const fb = new FrameBuffer(10, 10);
    fb.setPixel(2.7, 3.9, GREEN);
    expect(fb.getPixel(2, 3)).toEqual(GREEN);
  });
});

// ── clear ───────────────────────────────────────────────────────────────

describe('clear', () => {
  test('fills entire buffer with a color', () => {
    const fb = new FrameBuffer(10, 10);
    fb.clear(RED);
    for (let y = 0; y < 10; y++)
      for (let x = 0; x < 10; x++)
        expect(fb.getPixel(x, y)).toEqual(RED);
  });
});

// ── fillRect / drawRect ─────────────────────────────────────────────────

describe('fillRect', () => {
  test('fills a rectangle region', () => {
    const fb = new FrameBuffer(20, 20);
    fb.fillRect(5, 5, 10, 10, BLUE);
    // Inside
    expect(fb.getPixel(5, 5)).toEqual(BLUE);
    expect(fb.getPixel(14, 14)).toEqual(BLUE);
    // Outside
    expect(fb.getPixel(4, 4)).toEqual(TRANSPARENT);
    expect(fb.getPixel(15, 15)).toEqual(TRANSPARENT);
  });

  test('clips to buffer boundaries', () => {
    const fb = new FrameBuffer(10, 10);
    fb.fillRect(-5, -5, 20, 20, RED);
    expect(fb.getPixel(0, 0)).toEqual(RED);
    expect(fb.getPixel(9, 9)).toEqual(RED);
  });
});

describe('drawRect', () => {
  test('draws rectangle outline', () => {
    const fb = new FrameBuffer(20, 20);
    fb.drawRect(2, 2, 6, 6, WHITE);
    // Top edge
    expect(fb.getPixel(2, 2)).toEqual(WHITE);
    expect(fb.getPixel(7, 2)).toEqual(WHITE);
    // Bottom edge
    expect(fb.getPixel(2, 7)).toEqual(WHITE);
    // Left edge
    expect(fb.getPixel(2, 4)).toEqual(WHITE);
    // Right edge
    expect(fb.getPixel(7, 4)).toEqual(WHITE);
    // Interior should be empty
    expect(fb.getPixel(4, 4)).toEqual(TRANSPARENT);
  });
});

// ── drawLine ────────────────────────────────────────────────────────────

describe('drawLine', () => {
  test('draws a horizontal line', () => {
    const fb = new FrameBuffer(20, 20);
    fb.drawLine(2, 5, 10, 5, RED);
    for (let x = 2; x <= 10; x++) expect(fb.getPixel(x, 5)).toEqual(RED);
    expect(fb.getPixel(1, 5)).toEqual(TRANSPARENT);
    expect(fb.getPixel(11, 5)).toEqual(TRANSPARENT);
  });

  test('draws a vertical line', () => {
    const fb = new FrameBuffer(20, 20);
    fb.drawLine(5, 2, 5, 10, GREEN);
    for (let y = 2; y <= 10; y++) expect(fb.getPixel(5, y)).toEqual(GREEN);
  });

  test('draws a diagonal line', () => {
    const fb = new FrameBuffer(20, 20);
    fb.drawLine(0, 0, 9, 9, WHITE);
    // Bresenham diagonal: every pixel on the diagonal
    for (let i = 0; i <= 9; i++) expect(fb.getPixel(i, i)).toEqual(WHITE);
  });

  test('thick line covers multiple pixels', () => {
    const fb = new FrameBuffer(20, 20);
    fb.drawLine(5, 10, 15, 10, RED, 3);
    // Center line
    expect(fb.getPixel(10, 10)).toEqual(RED);
    // Should have lines at y=9 and y=11 too (thickness 3)
    expect(fb.getPixel(10, 9)).toEqual(RED);
    expect(fb.getPixel(10, 11)).toEqual(RED);
  });
});

// ── drawCircle / fillCircle ─────────────────────────────────────────────

describe('circle', () => {
  test('drawCircle sets outline pixels', () => {
    const fb = new FrameBuffer(30, 30);
    fb.drawCircle(15, 15, 10, WHITE);
    // Top of circle
    expect(fb.getPixel(15, 5)).toEqual(WHITE);
    // Bottom of circle
    expect(fb.getPixel(15, 25)).toEqual(WHITE);
    // Center should be empty
    expect(fb.getPixel(15, 15)).toEqual(TRANSPARENT);
  });

  test('fillCircle fills interior', () => {
    const fb = new FrameBuffer(30, 30);
    fb.fillCircle(15, 15, 5, RED);
    // Center
    expect(fb.getPixel(15, 15)).toEqual(RED);
    // Edge
    expect(fb.getPixel(15, 10)).toEqual(RED);
    // Outside
    expect(fb.getPixel(15, 8)).toEqual(TRANSPARENT);
  });
});

// ── drawEllipse / fillEllipse ───────────────────────────────────────────

describe('ellipse', () => {
  test('drawEllipse renders an outline', () => {
    const fb = new FrameBuffer(40, 30);
    fb.drawEllipse(20, 15, 15, 10, GREEN);
    // Right-most point of ellipse (approx)
    expect(fb.getPixel(35, 15)).toEqual(GREEN);
    // Center is not drawn
    expect(fb.getPixel(20, 15)).toEqual(TRANSPARENT);
  });

  test('fillEllipse fills interior', () => {
    const fb = new FrameBuffer(40, 30);
    fb.fillEllipse(20, 15, 10, 5, BLUE);
    expect(fb.getPixel(20, 15)).toEqual(BLUE);
    expect(fb.getPixel(25, 15)).toEqual(BLUE);
  });
});

// ── drawPolygon / fillPolygon ───────────────────────────────────────────

describe('polygon', () => {
  test('drawPolygon draws outline of triangle', () => {
    const fb = new FrameBuffer(30, 30);
    const tri: [number, number][] = [[15, 5], [5, 25], [25, 25]];
    fb.drawPolygon(tri, WHITE);
    // Bottom edge
    expect(fb.getPixel(15, 25)).toEqual(WHITE);
    // Top vertex
    expect(fb.getPixel(15, 5)).toEqual(WHITE);
  });

  test('fillPolygon fills a rectangle-like polygon', () => {
    const fb = new FrameBuffer(20, 20);
    const rect: [number, number][] = [[2, 2], [12, 2], [12, 12], [2, 12]];
    fb.fillPolygon(rect, RED);
    expect(fb.getPixel(7, 7)).toEqual(RED);
    expect(fb.getPixel(2, 2)).toEqual(RED);
    expect(fb.getPixel(1, 1)).toEqual(TRANSPARENT);
  });
});

// ── drawRoundedRect / fillRoundedRect ───────────────────────────────────

describe('rounded rect', () => {
  test('drawRoundedRect draws outline with rounded corners', () => {
    const fb = new FrameBuffer(30, 30);
    fb.drawRoundedRect(5, 5, 20, 20, 4, WHITE);
    // Mid top edge
    expect(fb.getPixel(15, 5)).toEqual(WHITE);
    // Mid left edge
    expect(fb.getPixel(5, 15)).toEqual(WHITE);
  });

  test('fillRoundedRect fills interior', () => {
    const fb = new FrameBuffer(30, 30);
    fb.fillRoundedRect(5, 5, 20, 20, 4, GREEN);
    // Center
    expect(fb.getPixel(15, 15)).toEqual(GREEN);
    // Inside but near edge
    expect(fb.getPixel(10, 10)).toEqual(GREEN);
  });
});

// ── drawBezier ──────────────────────────────────────────────────────────

describe('drawBezier', () => {
  test('draws a cubic bezier curve', () => {
    const fb = new FrameBuffer(50, 50);
    fb.drawBezier([5, 25], [15, 5], [35, 45], [45, 25], RED);
    // Start and end points should be set
    expect(fb.getPixel(5, 25)).toEqual(RED);
    expect(fb.getPixel(45, 25)).toEqual(RED);
  });
});

// ── blitImage / blitImageRegion ─────────────────────────────────────────

describe('blitImage', () => {
  test('composites one buffer onto another', () => {
    const dst = new FrameBuffer(20, 20);
    dst.clear(BLACK);
    const src = new FrameBuffer(5, 5);
    src.clear(RED);
    dst.blitImage(src, 3, 3);
    expect(dst.getPixel(3, 3)).toEqual(RED);
    expect(dst.getPixel(7, 7)).toEqual(RED);
    expect(dst.getPixel(8, 8)).toEqual(BLACK);
  });

  test('blitImage with alpha < 1 reduces opacity', () => {
    const dst = new FrameBuffer(10, 10);
    dst.clear(BLACK);
    const src = new FrameBuffer(5, 5);
    src.clear(WHITE);
    dst.blitImage(src, 0, 0, undefined, undefined, 0.5);
    const p = dst.getPixel(2, 2);
    // Should be a blend, not pure white or pure black
    expect(p.r).toBeGreaterThan(0);
    expect(p.r).toBeLessThan(255);
  });
});

describe('blitImageRegion', () => {
  test('copies a sub-region from source', () => {
    const src = new FrameBuffer(20, 20);
    src.fillRect(5, 5, 5, 5, GREEN);
    const dst = new FrameBuffer(20, 20);
    dst.clear(BLACK);
    dst.blitImageRegion(src, 5, 5, 5, 5, 0, 0);
    expect(dst.getPixel(0, 0)).toEqual(GREEN);
    expect(dst.getPixel(4, 4)).toEqual(GREEN);
  });
});

// ── alphaComposite ──────────────────────────────────────────────────────

describe('alphaComposite', () => {
  test('normal mode composites source over destination', () => {
    const dst = new FrameBuffer(5, 5);
    dst.clear(BLUE);
    const src = new FrameBuffer(5, 5);
    src.clear(RED);
    dst.alphaComposite(src, 'normal');
    expect(dst.getPixel(0, 0)).toEqual(RED);
  });

  test('multiply blend mode', () => {
    const dst = new FrameBuffer(5, 5);
    dst.clear({ r: 200, g: 200, b: 200, a: 255 });
    const src = new FrameBuffer(5, 5);
    src.clear({ r: 128, g: 128, b: 128, a: 255 });
    dst.alphaComposite(src, 'multiply');
    const p = dst.getPixel(0, 0);
    // multiply: (200*128)/255 ≈ 100
    expect(p.r).toBeGreaterThan(90);
    expect(p.r).toBeLessThan(110);
  });

  test('screen blend mode', () => {
    const dst = new FrameBuffer(5, 5);
    dst.clear({ r: 100, g: 100, b: 100, a: 255 });
    const src = new FrameBuffer(5, 5);
    src.clear({ r: 100, g: 100, b: 100, a: 255 });
    dst.alphaComposite(src, 'screen');
    const p = dst.getPixel(0, 0);
    // screen: a + b - ab/255 = 100+100-100*100/255 ≈ 161
    expect(p.r).toBeGreaterThan(150);
    expect(p.r).toBeLessThan(170);
  });

  test('add blend mode clamps at 255', () => {
    const dst = new FrameBuffer(5, 5);
    dst.clear({ r: 200, g: 200, b: 200, a: 255 });
    const src = new FrameBuffer(5, 5);
    src.clear({ r: 200, g: 200, b: 200, a: 255 });
    dst.alphaComposite(src, 'add');
    const p = dst.getPixel(0, 0);
    expect(p.r).toBe(255); // clamped
  });

  test('subtract blend mode', () => {
    const dst = new FrameBuffer(5, 5);
    dst.clear({ r: 200, g: 200, b: 200, a: 255 });
    const src = new FrameBuffer(5, 5);
    src.clear({ r: 50, g: 50, b: 50, a: 255 });
    dst.alphaComposite(src, 'subtract');
    const p = dst.getPixel(0, 0);
    expect(p.r).toBe(150);
  });

  const modes: BlendMode[] = ['normal', 'multiply', 'screen', 'overlay', 'add', 'subtract'];
  test.each(modes)('blend mode %s does not crash', (mode) => {
    const dst = new FrameBuffer(5, 5); dst.clear(WHITE);
    const src = new FrameBuffer(5, 5); src.clear(HALF_RED);
    expect(() => dst.alphaComposite(src, mode)).not.toThrow();
  });
});

// ── drawText ────────────────────────────────────────────────────────────

describe('drawText', () => {
  test('renders text pixels into the buffer', async () => {
    const fb = new FrameBuffer(200, 50);
    fb.clear(BLACK);
    await fb.drawText('Hello', 10, 30, { font: TEST_FONT, size: 24, color: WHITE });
    // Count non-black pixels — some should have been drawn
    let nonBlack = 0;
    for (let y = 0; y < fb.height; y++)
      for (let x = 0; x < fb.width; x++) {
        const p = fb.getPixel(x, y);
        if (p.r > 0 || p.g > 0 || p.b > 0) nonBlack++;
      }
    expect(nonBlack).toBeGreaterThan(10);
  });

  test('throws with invalid font path', async () => {
    const fb = new FrameBuffer(100, 50);
    await expect(fb.drawText('X', 0, 0, { font: '/nonexistent.ttf' }))
      .rejects.toThrow(MotionForgeError);
  });

  test('throws when no font specified and no default', async () => {
    const fb = new FrameBuffer(100, 50);
    await expect(fb.drawText('X', 0, 0, {})).rejects.toThrow(MotionForgeError);
  });
});

// ── applyFilter ─────────────────────────────────────────────────────────

describe('applyFilter', () => {
  test('grayscale converts colors to gray', () => {
    const fb = new FrameBuffer(5, 5);
    fb.clear(RED);
    fb.applyFilter('grayscale');
    const p = fb.getPixel(0, 0);
    expect(p.r).toBe(p.g);
    expect(p.g).toBe(p.b);
  });

  test('sepia applies warm tone', () => {
    const fb = new FrameBuffer(5, 5);
    fb.clear({ r: 100, g: 100, b: 100, a: 255 });
    fb.applyFilter('sepia');
    const p = fb.getPixel(0, 0);
    expect(p.r).toBeGreaterThan(p.b); // sepia makes red > blue
  });

  test('invert inverts colors', () => {
    const fb = new FrameBuffer(5, 5);
    fb.clear({ r: 100, g: 150, b: 200, a: 255 });
    fb.applyFilter('invert');
    const p = fb.getPixel(0, 0);
    expect(p.r).toBe(155);
    expect(p.g).toBe(105);
    expect(p.b).toBe(55);
  });

  test('brightness doubles pixel values', () => {
    const fb = new FrameBuffer(5, 5);
    fb.clear({ r: 50, g: 50, b: 50, a: 255 });
    fb.applyFilter({ type: 'brightness', amount: 2 });
    const p = fb.getPixel(0, 0);
    expect(p.r).toBe(100);
  });

  test('blur smooths pixels', () => {
    const fb = new FrameBuffer(10, 10);
    fb.clear(BLACK);
    fb.setPixel(5, 5, WHITE);
    fb.applyFilter({ type: 'blur', amount: 1 });
    // Center pixel should no longer be pure white
    const p = fb.getPixel(5, 5);
    expect(p.r).toBeLessThan(255);
    expect(p.r).toBeGreaterThan(0);
  });

  test('sharpen does not crash', () => {
    const fb = new FrameBuffer(10, 10);
    fb.clear({ r: 128, g: 128, b: 128, a: 255 });
    expect(() => fb.applyFilter('sharpen')).not.toThrow();
  });

  test('vignette darkens edges', () => {
    const fb = new FrameBuffer(20, 20);
    fb.clear(WHITE);
    fb.applyFilter({ type: 'vignette', amount: 1 });
    const center = fb.getPixel(10, 10);
    const corner = fb.getPixel(0, 0);
    expect(center.r).toBeGreaterThan(corner.r);
  });

  test('contrast does not crash', () => {
    const fb = new FrameBuffer(5, 5);
    fb.clear({ r: 128, g: 128, b: 128, a: 255 });
    expect(() => fb.applyFilter({ type: 'contrast', amount: 1.5 })).not.toThrow();
  });

  test('saturation set to 0 produces grayscale', () => {
    const fb = new FrameBuffer(5, 5);
    fb.clear(RED);
    fb.applyFilter({ type: 'saturation', amount: 0 });
    const p = fb.getPixel(0, 0);
    expect(p.r).toBe(p.g);
    expect(p.g).toBe(p.b);
  });

  test('hue-rotate by 0 degrees is identity', () => {
    const fb = new FrameBuffer(5, 5);
    fb.clear({ r: 100, g: 150, b: 200, a: 255 });
    const before = fb.getPixel(0, 0);
    fb.applyFilter({ type: 'hue-rotate', amount: 0 });
    const after = fb.getPixel(0, 0);
    expect(Math.abs(after.r - before.r)).toBeLessThanOrEqual(1);
    expect(Math.abs(after.g - before.g)).toBeLessThanOrEqual(1);
    expect(Math.abs(after.b - before.b)).toBeLessThanOrEqual(1);
  });
});

// ── toPngBuffer / toJpegBuffer ──────────────────────────────────────────

describe('PNG export', () => {
  test('round-trips through PNG encode/decode', () => {
    const fb = new FrameBuffer(10, 10);
    fb.fillRect(2, 2, 5, 5, RED);
    const png = fb.toPngBuffer();
    expect(png).toBeInstanceOf(Buffer);
    expect(png.length).toBeGreaterThan(0);

    const restored = FrameBuffer.fromPngBuffer(png);
    expect(restored.width).toBe(10);
    expect(restored.height).toBe(10);
    expect(restored.getPixel(3, 3)).toEqual(RED);
    expect(restored.getPixel(0, 0)).toEqual(TRANSPARENT);
  });
});

describe('JPEG export', () => {
  test('produces a valid JPEG buffer', () => {
    const fb = new FrameBuffer(10, 10);
    fb.clear(BLUE);
    const jpg = fb.toJpegBuffer(80);
    expect(jpg).toBeInstanceOf(Buffer);
    expect(jpg.length).toBeGreaterThan(0);
    // JPEG magic bytes: 0xFF 0xD8
    expect(jpg[0]).toBe(0xFF);
    expect(jpg[1]).toBe(0xD8);
  });
});

// ── resize ──────────────────────────────────────────────────────────────

describe('resize', () => {
  test('nearest neighbor downscale', () => {
    const fb = new FrameBuffer(10, 10);
    fb.clear(RED);
    const small = fb.resize(5, 5, 'nearest');
    expect(small.width).toBe(5);
    expect(small.height).toBe(5);
    expect(small.getPixel(2, 2)).toEqual(RED);
  });

  test('bilinear upscale produces correct dimensions', () => {
    const fb = new FrameBuffer(5, 5);
    fb.clear(GREEN);
    const big = fb.resize(10, 10, 'bilinear');
    expect(big.width).toBe(10);
    expect(big.height).toBe(10);
    // Solid color should remain solid after upscale
    expect(big.getPixel(5, 5)).toEqual(GREEN);
  });

  test('bicubic resize runs without error', () => {
    const fb = new FrameBuffer(10, 10);
    fb.clear(BLUE);
    const result = fb.resize(20, 20, 'bicubic');
    expect(result.width).toBe(20);
    expect(result.height).toBe(20);
    // Solid color should be preserved
    const p = result.getPixel(10, 10);
    expect(p.b).toBeGreaterThan(200);
  });
});

// ── clone ───────────────────────────────────────────────────────────────

describe('clone', () => {
  test('creates an independent copy', () => {
    const fb = new FrameBuffer(10, 10);
    fb.clear(RED);
    const copy = fb.clone();
    expect(copy.getPixel(0, 0)).toEqual(RED);
    copy.setPixel(0, 0, BLUE);
    expect(fb.getPixel(0, 0)).toEqual(RED); // original unchanged
    expect(copy.getPixel(0, 0)).toEqual(BLUE);
  });

  test('clone has separate SharedArrayBuffer', () => {
    const fb = new FrameBuffer(10, 10);
    const copy = fb.clone();
    expect(copy.buffer).not.toBe(fb.buffer);
  });
});

// ── diff ────────────────────────────────────────────────────────────────

describe('diff', () => {
  test('identical buffers return 0%', () => {
    const a = new FrameBuffer(10, 10);
    a.clear(RED);
    const b = a.clone();
    expect(a.diff(b)).toBe(0);
  });

  test('completely different buffers return 100%', () => {
    const a = new FrameBuffer(10, 10);
    a.clear(RED);
    const b = new FrameBuffer(10, 10);
    b.clear(BLUE);
    expect(a.diff(b)).toBe(100);
  });

  test('partial difference returns correct percentage', () => {
    const a = new FrameBuffer(10, 10); // 100 pixels
    a.clear(RED);
    const b = a.clone();
    // Change 50 pixels
    b.fillRect(0, 0, 10, 5, BLUE);
    expect(a.diff(b)).toBe(50);
  });

  test('different sizes return 100%', () => {
    const a = new FrameBuffer(10, 10);
    const b = new FrameBuffer(5, 5);
    expect(a.diff(b)).toBe(100);
  });
});
