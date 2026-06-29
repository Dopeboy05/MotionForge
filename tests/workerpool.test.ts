import { WorkerPool } from '../src/WorkerPool.js';
import { Composition } from '../src/Composition.js';
import { Renderer } from '../src/Renderer.js';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

const TMP = '/tmp/motionforge-worker-tests';

beforeAll(() => mkdirSync(TMP, { recursive: true }));
afterAll(() => rmSync(TMP, { recursive: true, force: true }));

function makeComp(duration = 1, fps = 10, w = 32, h = 32): Composition {
  const comp = new Composition({ duration, fps, width: w, height: h });
  comp.addLayer({
    id: 'bg',
    render: (fb, ctx) => {
      const r = Math.round(ctx.progress * 255);
      fb.clear({ r, g: 0, b: 0, a: 255 });
    },
  });
  return comp;
}

// ── WorkerPool ──────────────────────────────────────────────────────────

describe('WorkerPool — renderBatch', () => {
  test('renders all frames in a batch', async () => {
    const pool = new WorkerPool({ concurrency: 2 });
    const comp = makeComp(0.5, 10, 16, 16);
    const results = await pool.renderBatch(comp, 0, 4);
    expect(results).toHaveLength(5);
    expect(results[0].frame).toBe(0);
    expect(results[4].frame).toBe(4);
    expect(results[0].data.length).toBe(16 * 16 * 4);
  });

  test('calls onFrame callback', async () => {
    const pool = new WorkerPool({ concurrency: 3 });
    const comp = makeComp(0.5, 10, 16, 16);
    const calls: number[] = [];
    await pool.renderBatch(comp, 0, 4, (frame) => calls.push(frame));
    expect(calls).toHaveLength(5);
  });

  test('getConcurrency returns configured value', () => {
    expect(new WorkerPool({ concurrency: 8 }).getConcurrency()).toBe(8);
    // Default should be > 0
    expect(new WorkerPool().getConcurrency()).toBeGreaterThan(0);
  });
});

describe('WorkerPool — renderStream', () => {
  test('yields frames in order', async () => {
    const pool = new WorkerPool({ concurrency: 2 });
    const comp = makeComp(0.5, 10, 16, 16);
    const frames: number[] = [];
    for await (const f of pool.renderStream(comp, 0, 4)) {
      frames.push(f.frame);
    }
    expect(frames).toEqual([0, 1, 2, 3, 4]);
  });
});

// ── Renderer.renderParallel ─────────────────────────────────────────────

describe('Renderer — renderParallel', () => {
  test('produces a valid MP4 file', async () => {
    const renderer = new Renderer();
    const comp = makeComp(1, 10, 64, 64);
    const out = join(TMP, 'parallel.mp4');

    await renderer.renderParallel(comp, {
      output: out,
      concurrency: 2,
    });

    expect(existsSync(out)).toBe(true);
    const probe = execSync(
      `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${out}"`,
      { encoding: 'utf-8' }
    ).trim();
    expect(parseFloat(probe)).toBeGreaterThan(0.5);
  }, 30000);

  test('reports progress', async () => {
    const renderer = new Renderer();
    const comp = makeComp(0.5, 10, 32, 32);
    const out = join(TMP, 'parallel-progress.mp4');
    const progress: number[] = [];

    await renderer.renderParallel(comp, {
      output: out,
      concurrency: 2,
      onProgress: (p) => progress.push(p.percent),
    });

    expect(progress.length).toBeGreaterThan(0);
    expect(progress[progress.length - 1]).toBe(100);
  }, 30000);
});
