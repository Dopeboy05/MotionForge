import { AssetManager } from '../src/AssetManager.js';
import { FrameBuffer } from '../src/FrameBuffer.js';
import { AssetError } from '../src/types.js';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const FIXTURES = '/tmp/motionforge-test-fixtures';
const TEST_FONT = '/usr/share/fonts/truetype/freefont/FreeSansBold.ttf';

// Create test fixtures before tests
beforeAll(() => {
  mkdirSync(FIXTURES, { recursive: true });

  // Create a small test PNG
  const fb = new FrameBuffer(4, 4);
  fb.clear({ r: 255, g: 0, b: 0, a: 255 });
  writeFileSync(join(FIXTURES, 'red.png'), fb.toPngBuffer());

  // Create a small test JPEG
  writeFileSync(join(FIXTURES, 'blue.jpg'), (() => {
    const jfb = new FrameBuffer(4, 4);
    jfb.clear({ r: 0, g: 0, b: 255, a: 255 });
    return jfb.toJpegBuffer(90);
  })());

  // Create a dummy audio file
  writeFileSync(join(FIXTURES, 'test.mp3'), Buffer.alloc(1024));

  // Create a dummy text file
  writeFileSync(join(FIXTURES, 'data.txt'), 'hello world');
});

afterAll(() => {
  rmSync(FIXTURES, { recursive: true, force: true });
});

// ── Image loading ───────────────────────────────────────────────────────

describe('AssetManager — images', () => {
  test('loads a PNG as FrameBuffer', async () => {
    const assets = new AssetManager();
    const img = await assets.getImage(join(FIXTURES, 'red.png'));
    expect(img).toBeInstanceOf(FrameBuffer);
    expect(img.width).toBe(4);
    expect(img.height).toBe(4);
    const p = img.getPixel(0, 0);
    expect(p.r).toBe(255);
    expect(p.a).toBe(255);
  });

  test('loads a JPEG as FrameBuffer', async () => {
    const assets = new AssetManager();
    const img = await assets.getImage(join(FIXTURES, 'blue.jpg'));
    expect(img).toBeInstanceOf(FrameBuffer);
    expect(img.width).toBe(4);
    expect(img.height).toBe(4);
    // JPEG is lossy, so just check blue channel is dominant
    const p = img.getPixel(0, 0);
    expect(p.b).toBeGreaterThan(p.r);
  });

  test('caches image after first load', async () => {
    const assets = new AssetManager();
    const img1 = await assets.getImage(join(FIXTURES, 'red.png'));
    const img2 = await assets.getImage(join(FIXTURES, 'red.png'));
    expect(img1).toBe(img2); // same object reference
  });

  test('throws on non-existent image', async () => {
    const assets = new AssetManager();
    await expect(assets.getImage('/nonexistent.png')).rejects.toThrow(AssetError);
  });

  test('throws on unsupported format', async () => {
    const assets = new AssetManager();
    await expect(assets.getImage(join(FIXTURES, 'data.txt'))).rejects.toThrow(AssetError);
  });
});

// ── Font loading ────────────────────────────────────────────────────────

describe('AssetManager — fonts', () => {
  test('loads a TTF font', async () => {
    const assets = new AssetManager();
    const font = await assets.getFont(TEST_FONT);
    expect(font).toBeDefined();
    expect(font.unitsPerEm).toBeGreaterThan(0);
  });

  test('caches font after first load', async () => {
    const assets = new AssetManager();
    const f1 = await assets.getFont(TEST_FONT);
    const f2 = await assets.getFont(TEST_FONT);
    expect(f1).toBe(f2);
  });

  test('throws on non-existent font', async () => {
    const assets = new AssetManager();
    await expect(assets.getFont('/nonexistent.ttf')).rejects.toThrow(AssetError);
  });
});

// ── Audio metadata ──────────────────────────────────────────────────────

describe('AssetManager — audio', () => {
  test('loads audio metadata', async () => {
    const assets = new AssetManager();
    const meta = await assets.getAudioMeta(join(FIXTURES, 'test.mp3'));
    expect(meta.path).toBe(join(FIXTURES, 'test.mp3'));
    expect(meta.sizeBytes).toBe(1024);
  });

  test('caches audio metadata', async () => {
    const assets = new AssetManager();
    const m1 = await assets.getAudioMeta(join(FIXTURES, 'test.mp3'));
    const m2 = await assets.getAudioMeta(join(FIXTURES, 'test.mp3'));
    expect(m1).toBe(m2);
  });
});

// ── Preload ─────────────────────────────────────────────────────────────

describe('AssetManager — preload', () => {
  test('preloads multiple assets in parallel', async () => {
    const assets = new AssetManager();
    await assets.preload([
      join(FIXTURES, 'red.png'),
      join(FIXTURES, 'test.mp3'),
      TEST_FONT,
    ]);
    expect(assets.imageCacheSize).toBe(1);
    expect(assets.fontCacheSize).toBe(1);
  });

  test('preload does not throw for mixed valid assets', async () => {
    const assets = new AssetManager();
    await expect(
      assets.preload([join(FIXTURES, 'red.png'), join(FIXTURES, 'data.txt')])
    ).resolves.not.toThrow();
  });
});

// ── Cache management ────────────────────────────────────────────────────

describe('AssetManager — cache', () => {
  test('clearAll empties all caches', async () => {
    const assets = new AssetManager();
    await assets.getImage(join(FIXTURES, 'red.png'));
    await assets.getFont(TEST_FONT);
    assets.clearAll();
    expect(assets.imageCacheSize).toBe(0);
    expect(assets.fontCacheSize).toBe(0);
  });

  test('cache sizes are reported correctly', async () => {
    const assets = new AssetManager();
    expect(assets.imageCacheSize).toBe(0);
    await assets.getImage(join(FIXTURES, 'red.png'));
    expect(assets.imageCacheSize).toBe(1);
    await assets.getImage(join(FIXTURES, 'blue.jpg'));
    expect(assets.imageCacheSize).toBe(2);
  });
});

// ── Video frame (placeholder) ───────────────────────────────────────────

describe('AssetManager — video frames', () => {
  test('throws informative error for video frame extraction', async () => {
    const assets = new AssetManager();
    await expect(
      assets.getVideoFrame(join(FIXTURES, 'test.mp3'), 0)
    ).rejects.toThrow('ffmpeg');
  });

  test('throws for non-existent video', async () => {
    const assets = new AssetManager();
    await expect(
      assets.getVideoFrame('/nonexistent.mp4', 0)
    ).rejects.toThrow(AssetError);
  });
});

// ── Raw file ────────────────────────────────────────────────────────────

describe('AssetManager — raw files', () => {
  test('loads any file as Buffer', async () => {
    const assets = new AssetManager();
    const buf = await assets.getRawFile(join(FIXTURES, 'data.txt'));
    expect(buf.toString()).toBe('hello world');
  });

  test('caches raw files', async () => {
    const assets = new AssetManager();
    const b1 = await assets.getRawFile(join(FIXTURES, 'data.txt'));
    const b2 = await assets.getRawFile(join(FIXTURES, 'data.txt'));
    expect(b1).toBe(b2);
  });
});
