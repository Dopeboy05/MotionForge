import { interpolate, spring, clearSpringCache, _setFrameState, useCurrentFrame, fps, durationInFrames } from '../src/animation.js';

beforeEach(() => {
  clearSpringCache();
});

// ── interpolate — basic ─────────────────────────────────────────────────

describe('interpolate — basic', () => {
  test('linear mapping 0→100', () => {
    expect(interpolate(0, [0, 1], [0, 100])).toBe(0);
    expect(interpolate(0.5, [0, 1], [0, 100])).toBe(50);
    expect(interpolate(1, [0, 1], [0, 100])).toBe(100);
  });

  test('maps midpoint correctly', () => {
    expect(interpolate(5, [0, 10], [0, 200])).toBe(100);
  });

  test('clamps below inputRange by default', () => {
    expect(interpolate(-1, [0, 1], [0, 100])).toBe(0);
  });

  test('clamps above inputRange by default', () => {
    expect(interpolate(2, [0, 1], [0, 100])).toBe(100);
  });

  test('extrapolate: extend goes beyond range', () => {
    expect(interpolate(2, [0, 1], [0, 100], { extrapolate: 'extend' })).toBe(200);
    expect(interpolate(-1, [0, 1], [0, 100], { extrapolate: 'extend' })).toBe(-100);
  });

  test('reversed output range', () => {
    expect(interpolate(0.5, [0, 1], [100, 0])).toBe(50);
  });

  test('throws if ranges have mismatched lengths', () => {
    expect(() => interpolate(0.5, [0, 1], [0])).toThrow();
  });

  test('throws if ranges have fewer than 2 values', () => {
    expect(() => interpolate(0.5, [0], [0])).toThrow();
  });
});

// ── interpolate — multi-segment ─────────────────────────────────────────

describe('interpolate — multi-segment', () => {
  test('3-segment: 0→100→0', () => {
    expect(interpolate(0, [0, 0.5, 1], [0, 100, 0])).toBe(0);
    expect(interpolate(0.25, [0, 0.5, 1], [0, 100, 0])).toBe(50);
    expect(interpolate(0.5, [0, 0.5, 1], [0, 100, 0])).toBe(100);
    expect(interpolate(0.75, [0, 0.5, 1], [0, 100, 0])).toBe(50);
    expect(interpolate(1, [0, 0.5, 1], [0, 100, 0])).toBe(0);
  });

  test('4-segment keyframes', () => {
    const result = interpolate(1.5, [0, 1, 2, 3], [0, 100, 200, 300]);
    expect(result).toBe(150);
  });
});

// ── interpolate — easing functions ──────────────────────────────────────

describe('interpolate — easing', () => {
  test('easeIn starts slow', () => {
    const eased = interpolate(0.25, [0, 1], [0, 100], { easing: 'easeIn' });
    const linear = interpolate(0.25, [0, 1], [0, 100], { easing: 'linear' });
    expect(eased).toBeLessThan(linear);
  });

  test('easeOut starts fast', () => {
    const eased = interpolate(0.25, [0, 1], [0, 100], { easing: 'easeOut' });
    const linear = interpolate(0.25, [0, 1], [0, 100], { easing: 'linear' });
    expect(eased).toBeGreaterThan(linear);
  });

  test('easeInOut is symmetric', () => {
    const at25 = interpolate(0.25, [0, 1], [0, 100], { easing: 'easeInOut' });
    const at75 = interpolate(0.75, [0, 1], [0, 100], { easing: 'easeInOut' });
    expect(at25 + at75).toBeCloseTo(100, 5);
  });

  test('easeInCubic at endpoints', () => {
    expect(interpolate(0, [0, 1], [0, 100], { easing: 'easeInCubic' })).toBe(0);
    expect(interpolate(1, [0, 1], [0, 100], { easing: 'easeInCubic' })).toBe(100);
  });

  test('easeOutCubic at endpoints', () => {
    expect(interpolate(0, [0, 1], [0, 100], { easing: 'easeOutCubic' })).toBe(0);
    expect(interpolate(1, [0, 1], [0, 100], { easing: 'easeOutCubic' })).toBe(100);
  });

  test('easeInOutCubic at endpoints and midpoint', () => {
    expect(interpolate(0, [0, 1], [0, 100], { easing: 'easeInOutCubic' })).toBe(0);
    expect(interpolate(1, [0, 1], [0, 100], { easing: 'easeInOutCubic' })).toBe(100);
    expect(interpolate(0.5, [0, 1], [0, 100], { easing: 'easeInOutCubic' })).toBe(50);
  });

  test('easeInElastic at endpoints', () => {
    expect(interpolate(0, [0, 1], [0, 100], { easing: 'easeInElastic' })).toBe(0);
    expect(interpolate(1, [0, 1], [0, 100], { easing: 'easeInElastic' })).toBe(100);
  });

  test('easeOutElastic at endpoints', () => {
    expect(interpolate(0, [0, 1], [0, 100], { easing: 'easeOutElastic' })).toBe(0);
    expect(interpolate(1, [0, 1], [0, 100], { easing: 'easeOutElastic' })).toBe(100);
  });

  test('easeOutBounce at endpoints', () => {
    expect(interpolate(0, [0, 1], [0, 100], { easing: 'easeOutBounce' })).toBe(0);
    expect(interpolate(1, [0, 1], [0, 100], { easing: 'easeOutBounce' })).toBeCloseTo(100, 5);
  });

  test('easeInBounce at endpoints', () => {
    expect(interpolate(0, [0, 1], [0, 100], { easing: 'easeInBounce' })).toBeCloseTo(0, 5);
    expect(interpolate(1, [0, 1], [0, 100], { easing: 'easeInBounce' })).toBe(100);
  });

  // All easing functions produce valid output in [0, 1] midrange (some elastic/bounce overshoot is allowed)
  const allEasings = [
    'linear', 'easeIn', 'easeOut', 'easeInOut',
    'easeInCubic', 'easeOutCubic', 'easeInOutCubic',
    'easeInElastic', 'easeOutElastic',
    'easeInBounce', 'easeOutBounce',
  ] as const;
  test.each(allEasings)('%s does not crash for t ∈ [0,1]', (name) => {
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      expect(() => interpolate(t, [0, 1], [0, 100], { easing: name })).not.toThrow();
    }
  });
});

// ── interpolate — steps ─────────────────────────────────────────────────

describe('interpolate — steps', () => {
  test('steps(4) produces 4 discrete levels', () => {
    const vals = new Set<number>();
    for (let i = 0; i <= 100; i++) {
      vals.add(interpolate(i / 100, [0, 1], [0, 100], { easing: 'steps(4)' }));
    }
    // Should have at most 5 values (0, 25, 50, 75, 100)
    expect(vals.size).toBeLessThanOrEqual(5);
    expect(vals.size).toBeGreaterThanOrEqual(4);
  });

  test('steps(1) is always 0 until reaching 1', () => {
    expect(interpolate(0.5, [0, 1], [0, 100], { easing: 'steps(1)' })).toBe(0);
    expect(interpolate(1, [0, 1], [0, 100], { easing: 'steps(1)' })).toBe(100);
  });
});

// ── spring ──────────────────────────────────────────────────────────────

describe('spring', () => {
  test('starts at from value', () => {
    const val = spring({ frame: 0, fps: 30 });
    expect(val).toBe(0); // default from=0
  });

  test('converges toward to value', () => {
    const val = spring({ frame: 60, fps: 30 });
    expect(val).toBeGreaterThan(0.9);
    expect(val).toBeLessThanOrEqual(1.1); // may slightly overshoot
  });

  test('custom from/to range', () => {
    const val = spring({ frame: 0, fps: 30, from: 100, to: 200 });
    expect(val).toBe(100);
    const later = spring({ frame: 60, fps: 30, from: 100, to: 200 });
    expect(later).toBeGreaterThan(190);
  });

  test('higher stiffness converges faster', () => {
    const stiff = spring({ frame: 10, fps: 30, stiffness: 300, damping: 26 });
    const soft = spring({ frame: 10, fps: 30, stiffness: 50, damping: 26 });
    expect(Math.abs(stiff - 1)).toBeLessThan(Math.abs(soft - 1));
  });

  test('deterministic: same options + frame = same output', () => {
    clearSpringCache();
    const a = spring({ frame: 15, fps: 30, mass: 1, stiffness: 170, damping: 26 });
    clearSpringCache();
    const b = spring({ frame: 15, fps: 30, mass: 1, stiffness: 170, damping: 26 });
    expect(a).toBe(b);
  });

  test('monotonically approaches target with high damping', () => {
    // Overdamped spring should not overshoot
    const vals: number[] = [];
    for (let f = 0; f <= 30; f++) {
      vals.push(spring({ frame: f, fps: 30, stiffness: 100, damping: 50 }));
    }
    for (let i = 1; i < vals.length; i++) {
      expect(vals[i]).toBeGreaterThanOrEqual(vals[i - 1] - 0.001);
    }
  });

  test('uses cache on repeated calls', () => {
    spring({ frame: 10, fps: 30 });
    // Second call should use cache and return same value
    const cached = spring({ frame: 10, fps: 30 });
    expect(cached).toBe(spring({ frame: 10, fps: 30 }));
  });
});

// ── standalone helpers ──────────────────────────────────────────────────

describe('standalone helpers', () => {
  test('useCurrentFrame returns frame set by _setFrameState', () => {
    _setFrameState(42, 30, 300);
    expect(useCurrentFrame()).toBe(42);
  });

  test('fps returns fps set by _setFrameState', () => {
    _setFrameState(0, 60, 600);
    expect(fps()).toBe(60);
  });

  test('durationInFrames returns value set by _setFrameState', () => {
    _setFrameState(0, 30, 450);
    expect(durationInFrames()).toBe(450);
  });
});
