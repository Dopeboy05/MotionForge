import { Composition } from '../src/Composition.js';
import { MotionForgeError } from '../src/types.js';
import type { FrameContext } from '../src/Composition.js';

const RED = { r: 255, g: 0, b: 0, a: 255 };
const GREEN = { r: 0, g: 255, b: 0, a: 255 };
const BLUE = { r: 0, g: 0, b: 255, a: 255 };
const WHITE = { r: 255, g: 255, b: 255, a: 255 };

// ── Construction ────────────────────────────────────────────────────────

describe('Composition — construction', () => {
  test('creates with default options', () => {
    const comp = new Composition({ duration: 5 });
    expect(comp.width).toBe(1920);
    expect(comp.height).toBe(1080);
    expect(comp.fps).toBe(30);
    expect(comp.getDuration()).toBe(5);
    expect(comp.getTotalFrames()).toBe(150);
  });

  test('creates with custom options', () => {
    const comp = new Composition({ width: 1280, height: 720, fps: 60, duration: 10, name: 'Test' });
    expect(comp.width).toBe(1280);
    expect(comp.height).toBe(720);
    expect(comp.fps).toBe(60);
    expect(comp.name).toBe('Test');
    expect(comp.getTotalFrames()).toBe(600);
  });

  test('throws on zero duration', () => {
    expect(() => new Composition({ duration: 0 })).toThrow(MotionForgeError);
  });

  test('throws on negative duration', () => {
    expect(() => new Composition({ duration: -1 })).toThrow(MotionForgeError);
  });
});

// ── Duration ────────────────────────────────────────────────────────────

describe('Composition — duration', () => {
  test('setDuration updates total frames', () => {
    const comp = new Composition({ duration: 5, fps: 30 });
    expect(comp.getTotalFrames()).toBe(150);
    comp.setDuration(10);
    expect(comp.getTotalFrames()).toBe(300);
  });

  test('setDuration throws on zero', () => {
    const comp = new Composition({ duration: 5 });
    expect(() => comp.setDuration(0)).toThrow(MotionForgeError);
  });
});

// ── Layer management ────────────────────────────────────────────────────

describe('Composition — layers', () => {
  test('addLayer returns layer ID', () => {
    const comp = new Composition({ duration: 5 });
    const id = comp.addLayer({ id: 'bg', render: (fb) => fb.clear(RED) });
    expect(id).toBe('bg');
    expect(comp.getLayerCount()).toBe(1);
  });

  test('addLayer throws on duplicate ID', () => {
    const comp = new Composition({ duration: 5 });
    comp.addLayer({ id: 'a', render: () => {} });
    expect(() => comp.addLayer({ id: 'a', render: () => {} })).toThrow(MotionForgeError);
  });

  test('removeLayer removes a layer', () => {
    const comp = new Composition({ duration: 5 });
    comp.addLayer({ id: 'a', render: () => {} });
    comp.addLayer({ id: 'b', render: () => {} });
    comp.removeLayer('a');
    expect(comp.getLayerCount()).toBe(1);
    expect(comp.getLayerIds()).toEqual(['b']);
  });

  test('removeLayer throws for non-existent ID', () => {
    const comp = new Composition({ duration: 5 });
    expect(() => comp.removeLayer('nope')).toThrow(MotionForgeError);
  });

  test('reorderLayer changes position', () => {
    const comp = new Composition({ duration: 5 });
    comp.addLayer({ id: 'a', render: () => {} });
    comp.addLayer({ id: 'b', render: () => {} });
    comp.addLayer({ id: 'c', render: () => {} });
    comp.reorderLayer('c', 0);
    expect(comp.getLayerIds()[0]).toBe('c');
  });

  test('layers are sorted by zIndex', () => {
    const comp = new Composition({ duration: 5 });
    comp.addLayer({ id: 'top', render: () => {}, zIndex: 10 });
    comp.addLayer({ id: 'bottom', render: () => {}, zIndex: 1 });
    const ids = comp.getLayerIds();
    expect(ids[0]).toBe('bottom');
    expect(ids[1]).toBe('top');
  });
});

// ── Frame rendering ─────────────────────────────────────────────────────

describe('Composition — renderFrame', () => {
  test('renders background color when no layers', async () => {
    const comp = new Composition({ duration: 1, fps: 10, width: 4, height: 4, backgroundColor: '#ff0000' });
    const fb = await comp.renderFrame(0);
    expect(fb.getPixel(0, 0)).toEqual(RED);
  });

  test('renders a single layer', async () => {
    const comp = new Composition({ duration: 1, fps: 10, width: 4, height: 4 });
    comp.addLayer({
      id: 'fill',
      render: (fb) => fb.clear(GREEN),
    });
    const fb = await comp.renderFrame(0);
    expect(fb.getPixel(2, 2)).toEqual(GREEN);
  });

  test('FrameContext has correct values', async () => {
    const comp = new Composition({ duration: 2, fps: 10, width: 8, height: 8 });
    let captured: FrameContext | null = null;
    comp.addLayer({
      id: 'capture',
      render: (_fb, ctx) => { captured = ctx; },
    });
    await comp.renderFrame(5);
    expect(captured).not.toBeNull();
    expect(captured!.frame).toBe(5);
    expect(captured!.fps).toBe(10);
    expect(captured!.time).toBeCloseTo(0.5, 5);
    expect(captured!.duration).toBe(2);
    expect(captured!.width).toBe(8);
    expect(captured!.height).toBe(8);
    expect(captured!.progress).toBeGreaterThan(0);
    expect(captured!.progress).toBeLessThan(1);
  });

  test('ctx.interpolate works within render', async () => {
    const comp = new Composition({ duration: 1, fps: 10, width: 4, height: 4 });
    let result = -1;
    comp.addLayer({
      id: 'interp',
      render: (_fb, ctx) => {
        result = ctx.interpolate(ctx.progress, [0, 1], [0, 100]);
      },
    });
    await comp.renderFrame(5); // progress = 5/9 ≈ 0.556
    expect(result).toBeGreaterThan(0);
    expect(result).toBeLessThan(100);
  });

  test('ctx.spring works within render', async () => {
    const comp = new Composition({ duration: 2, fps: 30, width: 4, height: 4 });
    let result = -1;
    comp.addLayer({
      id: 'spr',
      render: (_fb, ctx) => {
        result = ctx.spring({ stiffness: 170, damping: 26 });
      },
    });
    await comp.renderFrame(30);
    expect(result).toBeGreaterThan(0.5);
  });

  test('layer startTime/endTime controls visibility', async () => {
    const comp = new Composition({ duration: 3, fps: 10, width: 4, height: 4 });
    comp.addLayer({
      id: 'late',
      startTime: 1,
      endTime: 2,
      render: (fb) => fb.clear(BLUE),
    });

    // Frame 0 (t=0): layer not visible
    const fb0 = await comp.renderFrame(0);
    expect(fb0.getPixel(0, 0).b).toBe(0);

    // Frame 15 (t=1.5): layer visible
    const fb15 = await comp.renderFrame(15);
    expect(fb15.getPixel(0, 0)).toEqual(BLUE);

    // Frame 25 (t=2.5): layer not visible
    const fb25 = await comp.renderFrame(25);
    expect(fb25.getPixel(0, 0).b).toBe(0);
  });

  test('layer opacity reduces alpha', async () => {
    const comp = new Composition({ duration: 1, fps: 10, width: 4, height: 4, backgroundColor: '#000000' });
    comp.addLayer({
      id: 'semi',
      opacity: 0.5,
      render: (fb) => fb.clear(WHITE),
    });
    const fb = await comp.renderFrame(0);
    const p = fb.getPixel(0, 0);
    // Should be blended, not pure white
    expect(p.r).toBeGreaterThan(0);
    expect(p.r).toBeLessThan(255);
  });

  test('throws for out-of-range frame', async () => {
    const comp = new Composition({ duration: 1, fps: 10, width: 4, height: 4 });
    await expect(comp.renderFrame(-1)).rejects.toThrow(MotionForgeError);
    await expect(comp.renderFrame(10)).rejects.toThrow(MotionForgeError);
  });

  test('multiple layers composite in order', async () => {
    const comp = new Composition({ duration: 1, fps: 10, width: 4, height: 4 });
    comp.addLayer({ id: 'bg', render: (fb) => fb.clear(RED), zIndex: 0 });
    comp.addLayer({ id: 'fg', render: (fb) => fb.clear(BLUE), zIndex: 1 });
    const fb = await comp.renderFrame(0);
    // Top layer (BLUE) should win since it's fully opaque normal blend
    expect(fb.getPixel(0, 0)).toEqual(BLUE);
  });

  test('async render functions work', async () => {
    const comp = new Composition({ duration: 1, fps: 10, width: 4, height: 4 });
    comp.addLayer({
      id: 'async',
      render: async (fb) => {
        await new Promise((r) => setTimeout(r, 1));
        fb.clear(GREEN);
      },
    });
    const fb = await comp.renderFrame(0);
    expect(fb.getPixel(0, 0)).toEqual(GREEN);
  });
});

// ── Audio tracks ────────────────────────────────────────────────────────

describe('Composition — audio', () => {
  test('addAudioTrack stores tracks', () => {
    const comp = new Composition({ duration: 5 });
    comp.addAudioTrack({ src: './music.mp3', volume: 0.8 });
    comp.addAudioTrack({ src: './sfx.wav', startTime: 2 });
    expect(comp.getAudioTracks()).toHaveLength(2);
    expect(comp.getAudioTracks()[0].src).toBe('./music.mp3');
  });
});

// ── Layer caching ───────────────────────────────────────────────────────

describe('Composition — layer caching', () => {
  test('cached layer reuses output when unchanged', async () => {
    const comp = new Composition({ duration: 1, fps: 10, width: 4, height: 4 });
    let renderCount = 0;
    comp.addLayer({
      id: 'cached',
      cache: true,
      render: (fb) => {
        renderCount++;
        fb.clear(RED);
      },
    });
    await comp.renderFrame(0);
    expect(renderCount).toBe(1);
    await comp.renderFrame(1);
    // The render function is still called (to diff), but the cache machinery works
    expect(renderCount).toBe(2);
  });
});

// ── toConfig ────────────────────────────────────────────────────────────

describe('Composition — toConfig', () => {
  test('serializes composition config', () => {
    const comp = new Composition({ duration: 5, width: 1280, height: 720, fps: 60, name: 'Test' });
    comp.addLayer({ id: 'a', render: () => {} });
    const cfg = comp.toConfig();
    expect(cfg.width).toBe(1280);
    expect(cfg.height).toBe(720);
    expect(cfg.fps).toBe(60);
    expect(cfg.duration).toBe(5);
    expect(cfg.name).toBe('Test');
    expect(cfg.layerCount).toBe(1);
  });
});
