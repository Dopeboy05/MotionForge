import { Renderer } from '../src/Renderer.js';
import { Composition } from '../src/Composition.js';
import { RenderError } from '../src/types.js';
import { existsSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

const TMP = '/tmp/motionforge-renderer-tests';


beforeAll(() => {
  mkdirSync(TMP, { recursive: true });
});

afterAll(() => {
  rmSync(TMP, { recursive: true, force: true });
});

function makeSimpleComp(duration = 1, fps = 10, w = 64, h = 64): Composition {
  const comp = new Composition({ duration, fps, width: w, height: h, backgroundColor: '#000000' });
  comp.addLayer({
    id: 'bg',
    render: (fb, ctx) => {
      // Animate red intensity by frame
      const r = Math.round(ctx.progress * 255);
      fb.clear({ r, g: 0, b: 0, a: 255 });
    },
  });
  return comp;
}

// ── renderStill ─────────────────────────────────────────────────────────

describe('Renderer — renderStill', () => {
  test('renders a single frame to PNG', async () => {
    const renderer = new Renderer();
    const comp = makeSimpleComp();
    const out = join(TMP, 'still.png');
    await renderer.renderStill(comp, 0, out);
    expect(existsSync(out)).toBe(true);
    const data = readFileSync(out);
    // PNG magic bytes
    expect(data[0]).toBe(0x89);
    expect(data[1]).toBe(0x50);
  });

  test('renders a scaled-down still', async () => {
    const renderer = new Renderer();
    const comp = makeSimpleComp(1, 10, 128, 128);
    const out = join(TMP, 'still-half.png');
    await renderer.renderStill(comp, 0, out, 0.5);
    expect(existsSync(out)).toBe(true);
  });
});

// ── Full render to MP4 ──────────────────────────────────────────────────

describe('Renderer — render MP4', () => {
  test('produces a valid MP4 file', async () => {
    const renderer = new Renderer();
    const comp = makeSimpleComp(1, 10, 64, 64);
    const out = join(TMP, 'test.mp4');
    const progress: number[] = [];

    await renderer.render(comp, {
      output: out,
      codec: 'libx264',
      quality: 28,
      onProgress: (p) => progress.push(p.percent),
    });

    expect(existsSync(out)).toBe(true);
    const stat = readFileSync(out);
    expect(stat.length).toBeGreaterThan(100);

    // Verify with ffprobe
    const probe = execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${out}"`, { encoding: 'utf-8' }).trim();
    const duration = parseFloat(probe);
    expect(duration).toBeGreaterThan(0.5);
    expect(duration).toBeLessThan(2);

    // Progress should have been reported
    expect(progress.length).toBeGreaterThan(0);
    expect(progress[progress.length - 1]).toBe(100);
  }, 30000);

  test('renders a subset of frames', async () => {
    const renderer = new Renderer();
    const comp = makeSimpleComp(2, 10, 64, 64);
    const out = join(TMP, 'subset.mp4');

    await renderer.render(comp, {
      output: out,
      startFrame: 5,
      endFrame: 14,
    });

    expect(existsSync(out)).toBe(true);
    // Should be ~1 second (10 frames at 10fps)
    const probe = execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${out}"`, { encoding: 'utf-8' }).trim();
    const duration = parseFloat(probe);
    expect(duration).toBeGreaterThan(0.5);
    expect(duration).toBeLessThan(2);
  }, 30000);

  test('throws on invalid frame range', async () => {
    const renderer = new Renderer();
    const comp = makeSimpleComp(1, 10, 64, 64);
    await expect(
      renderer.render(comp, { output: join(TMP, 'bad.mp4'), startFrame: -1 })
    ).rejects.toThrow(RenderError);
  });

  test('renders with scale option', async () => {
    const renderer = new Renderer();
    const comp = makeSimpleComp(0.5, 10, 128, 128);
    const out = join(TMP, 'scaled.mp4');

    await renderer.render(comp, {
      output: out,
      scale: 0.5,
    });

    expect(existsSync(out)).toBe(true);
    // Verify resolution
    const probe = execSync(`ffprobe -v error -show_entries stream=width,height -of csv=p=0 "${out}"`, { encoding: 'utf-8' }).trim();
    const [w, h] = probe.split(',').map(Number);
    expect(w).toBe(64);
    expect(h).toBe(64);
  }, 30000);
});

// ── Image sequence ──────────────────────────────────────────────────────

describe('Renderer — image sequence', () => {
  test('renders PNG sequence', async () => {
    const renderer = new Renderer();
    const comp = makeSimpleComp(0.5, 10, 32, 32);
    const seqDir = join(TMP, 'seq');
    mkdirSync(seqDir, { recursive: true });

    await renderer.render(comp, {
      output: join(seqDir, 'frame_%d.png'),
      format: 'png-sequence',
    });

    // Should have 5 frames (0.5s * 10fps)
    expect(existsSync(join(seqDir, 'frame_000000.png'))).toBe(true);
    expect(existsSync(join(seqDir, 'frame_000004.png'))).toBe(true);
  }, 15000);
});
