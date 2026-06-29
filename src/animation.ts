/**
 * Animation helpers for MotionForge — interpolation with easing and physics-based springs.
 *
 * These are used inside every FrameContext as `ctx.interpolate` and `ctx.spring`,
 * and can also be imported standalone for component library development.
 *
 * @module animation
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * Named easing functions available for {@link interpolate}.
 */
export type EasingName =
  | 'linear'
  | 'easeIn'
  | 'easeOut'
  | 'easeInOut'
  | 'easeInCubic'
  | 'easeOutCubic'
  | 'easeInOutCubic'
  | 'easeInElastic'
  | 'easeOutElastic'
  | 'easeInBounce'
  | 'easeOutBounce';

/**
 * Options for {@link interpolate}.
 *
 * @example
 * interpolate(0.5, [0, 1], [0, 100], { easing: 'easeInOut' })
 */
export interface EasingOptions {
  /** Easing function name or a `steps(n)` string like `"steps(5)"`. Default `'linear'`. */
  easing?: EasingName | `steps(${number})`;
  /** If `'extend'`, values outside inputRange extrapolate. Default `'clamp'`. */
  extrapolate?: 'clamp' | 'extend';
}

/**
 * Options for {@link spring}.
 *
 * @example
 * spring({ frame: 15, fps: 30, mass: 1, stiffness: 180, damping: 12 })
 */
export interface SpringOptions {
  /** Current frame number. */
  frame: number;
  /** Frames per second of the composition. */
  fps: number;
  /** Mass of the spring object. Default 1. */
  mass?: number;
  /** Spring stiffness. Default 170. */
  stiffness?: number;
  /** Damping coefficient. Default 26. */
  damping?: number;
  /** Initial velocity. Default 0. */
  initialVelocity?: number;
  /** Start value. Default 0. */
  from?: number;
  /** End value. Default 1. */
  to?: number;
}

// ---------------------------------------------------------------------------
// Easing functions
// ---------------------------------------------------------------------------

/** Map of named easing functions. Each maps [0,1] → [0,1]. */
const easings: Record<EasingName, (t: number) => number> = {
  linear: (t) => t,
  easeIn: (t) => t * t,
  easeOut: (t) => t * (2 - t),
  easeInOut: (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
  easeInCubic: (t) => t * t * t,
  easeOutCubic: (t) => (--t) * t * t + 1,
  easeInOutCubic: (t) =>
    t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1,
  easeInElastic: (t) => {
    if (t === 0 || t === 1) return t;
    return -Math.pow(2, 10 * (t - 1)) * Math.sin((t - 1.075) * (2 * Math.PI) / 0.3);
  },
  easeOutElastic: (t) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t - 0.075) * (2 * Math.PI) / 0.3) + 1;
  },
  easeInBounce: (t) => 1 - easings.easeOutBounce(1 - t),
  easeOutBounce: (t) => {
    if (t < 1 / 2.75) return 7.5625 * t * t;
    if (t < 2 / 2.75) { t -= 1.5 / 2.75; return 7.5625 * t * t + 0.75; }
    if (t < 2.5 / 2.75) { t -= 2.25 / 2.75; return 7.5625 * t * t + 0.9375; }
    t -= 2.625 / 2.75; return 7.5625 * t * t + 0.984375;
  },
};

/**
 * Resolve an easing option string to a function.
 * Supports named easings and `steps(n)` syntax.
 */
function resolveEasing(easing: string): (t: number) => number {
  // steps(n)
  const stepsMatch = easing.match(/^steps\((\d+)\)$/);
  if (stepsMatch) {
    const n = parseInt(stepsMatch[1], 10);
    return (t: number) => Math.floor(t * n) / n;
  }
  const fn = easings[easing as EasingName];
  if (!fn) return easings.linear;
  return fn;
}

// ---------------------------------------------------------------------------
// interpolate
// ---------------------------------------------------------------------------

/**
 * Map a value from an input range to an output range with optional easing.
 *
 * Supports multi-segment ranges (more than 2 values) for complex keyframed
 * animations. Input is clamped to the input range by default.
 *
 * @param value - The driving value (typically `ctx.time` or `ctx.progress`).
 * @param inputRange - Ascending breakpoints (at least 2 values).
 * @param outputRange - Output values corresponding to each input breakpoint.
 * @param options - Easing and extrapolation options.
 * @returns The interpolated output value.
 *
 * @example
 * // Simple 0→100 mapping
 * interpolate(0.5, [0, 1], [0, 100]); // 50
 *
 * @example
 * // Multi-segment: 0→100→0
 * interpolate(0.75, [0, 0.5, 1], [0, 100, 0]); // 50
 *
 * @example
 * // With easing
 * interpolate(0.5, [0, 1], [0, 100], { easing: 'easeInOut' }); // ~50
 */
export function interpolate(
  value: number,
  inputRange: number[],
  outputRange: number[],
  options: EasingOptions = {}
): number {
  if (inputRange.length < 2 || inputRange.length !== outputRange.length) {
    throw new Error('inputRange and outputRange must have the same length (≥ 2)');
  }

  const { easing = 'linear', extrapolate = 'clamp' } = options;
  const easingFn = resolveEasing(easing as string);

  // Clamp to input range unless extrapolating
  let v = value;
  if (extrapolate === 'clamp') {
    v = Math.max(inputRange[0], Math.min(inputRange[inputRange.length - 1], v));
  }

  // Find the segment
  let segIdx = 0;
  for (let i = 1; i < inputRange.length; i++) {
    if (v <= inputRange[i]) { segIdx = i - 1; break; }
    segIdx = i - 1;
  }

  const inStart = inputRange[segIdx];
  const inEnd = inputRange[segIdx + 1];
  const outStart = outputRange[segIdx];
  const outEnd = outputRange[segIdx + 1];

  // Normalize to 0–1 within the segment
  const segLen = inEnd - inStart;
  const t = segLen === 0 ? 0 : (v - inStart) / segLen;
  // When extrapolating, allow t outside [0,1] so the easing extends naturally
  const easedT = extrapolate === 'extend' ? easingFn(t) : easingFn(Math.max(0, Math.min(1, t)));

  return outStart + (outEnd - outStart) * easedT;
}

// ---------------------------------------------------------------------------
// spring
// ---------------------------------------------------------------------------

/** Cache for spring simulation results: key → value at frame. */
const springCache = new Map<string, Map<number, number>>();

/**
 * Build a deterministic cache key for spring options (excluding frame).
 */
function springKey(opts: SpringOptions): string {
  return `${opts.fps}:${opts.mass ?? 1}:${opts.stiffness ?? 170}:${opts.damping ?? 26}:${opts.initialVelocity ?? 0}:${opts.from ?? 0}:${opts.to ?? 1}`;
}

/**
 * Physics-based spring animation.
 *
 * Simulates a critically/under/over-damped spring from frame 0 to the
 * requested frame. Results are cached per unique combination of options
 * so repeated calls for adjacent frames are efficient.
 *
 * @param options - Spring parameters including the current frame.
 * @returns The spring value at the given frame (typically converges to `to`).
 *
 * @example
 * // Default spring: 0 → 1
 * const val = spring({ frame: 15, fps: 30 }); // ~0.85
 *
 * @example
 * // Custom spring
 * const val = spring({ frame: 30, fps: 30, stiffness: 200, damping: 10 });
 */
export function spring(options: SpringOptions): number {
  const {
    frame,
    fps,
    mass = 1,
    stiffness = 170,
    damping = 26,
    initialVelocity = 0,
    from = 0,
    to = 1,
  } = options;

  const key = springKey(options);

  // Check cache
  let frameMap = springCache.get(key);
  if (frameMap) {
    const cached = frameMap.get(frame);
    if (cached !== undefined) return cached;
  } else {
    frameMap = new Map();
    springCache.set(key, frameMap);
  }

  // Find the highest cached frame to start simulation from
  let startFrame = 0;
  let velocity = initialVelocity;
  let position = from;

  if (frameMap.size > 0) {
    for (const [f] of frameMap) {
      if (f <= frame && f > startFrame) startFrame = f;
    }
    if (startFrame > 0) {
      position = frameMap.get(startFrame)!;
      // We need velocity too — re-simulate from 0 for accuracy
      // unless we also cache velocity. For simplicity, simulate from 0.
      startFrame = 0;
      position = from;
      velocity = initialVelocity;
    }
  }

  // Simulate spring forward using semi-implicit Euler integration
  const dt = 1 / fps;
  let pos = position;
  let vel = velocity;

  for (let f = 0; f <= frame; f++) {
    if (f > 0) {
      const springForce = -stiffness * (pos - to);
      const dampingForce = -damping * vel;
      const acceleration = (springForce + dampingForce) / mass;
      vel += acceleration * dt;
      pos += vel * dt;
    }
    frameMap.set(f, pos);
  }

  return pos;
}

/**
 * Clear the spring simulation cache. Useful between compositions.
 */
export function clearSpringCache(): void {
  springCache.clear();
}

// ---------------------------------------------------------------------------
// Standalone helpers for component libraries
// ---------------------------------------------------------------------------

/** Internal frame state — set by the composition before rendering each frame. */
let _currentFrame = 0;
let _fps = 30;
let _durationInFrames = 300;

/**
 * Set the global frame state. Called internally by Composition before each frame render.
 * @internal
 */
export function _setFrameState(frame: number, fps: number, durationInFrames: number): void {
  _currentFrame = frame;
  _fps = fps;
  _durationInFrames = durationInFrames;
}

/**
 * Get the current frame number. For use in component libraries outside layer functions.
 *
 * @example
 * const frame = useCurrentFrame(); // e.g. 42
 */
export function useCurrentFrame(): number {
  return _currentFrame;
}

/**
 * Get the composition's frames per second. For use outside layer functions.
 *
 * @example
 * const framesPerSecond = fps(); // e.g. 30
 */
export function fps(): number {
  return _fps;
}

/**
 * Get the total duration in frames. For use outside layer functions.
 *
 * @example
 * const total = durationInFrames(); // e.g. 300
 */
export function durationInFrames(): number {
  return _durationInFrames;
}
