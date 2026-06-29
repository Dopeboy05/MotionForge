/**
 * Animation helpers for MotionForge — interpolation with easing and physics-based springs.
 *
 * These are used inside every FrameContext as `ctx.interpolate` and `ctx.spring`,
 * and can also be imported standalone for component library development.
 *
 * @module animation
 */
/**
 * Named easing functions available for {@link interpolate}.
 */
export type EasingName = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'easeInCubic' | 'easeOutCubic' | 'easeInOutCubic' | 'easeInElastic' | 'easeOutElastic' | 'easeInBounce' | 'easeOutBounce';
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
export declare function interpolate(value: number, inputRange: number[], outputRange: number[], options?: EasingOptions): number;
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
export declare function spring(options: SpringOptions): number;
/**
 * Clear the spring simulation cache. Useful between compositions.
 */
export declare function clearSpringCache(): void;
/**
 * Set the global frame state. Called internally by Composition before each frame render.
 * @internal
 */
export declare function _setFrameState(frame: number, fps: number, durationInFrames: number): void;
/**
 * Get the current frame number. For use in component libraries outside layer functions.
 *
 * @example
 * const frame = useCurrentFrame(); // e.g. 42
 */
export declare function useCurrentFrame(): number;
/**
 * Get the composition's frames per second. For use outside layer functions.
 *
 * @example
 * const framesPerSecond = fps(); // e.g. 30
 */
export declare function fps(): number;
/**
 * Get the total duration in frames. For use outside layer functions.
 *
 * @example
 * const total = durationInFrames(); // e.g. 300
 */
export declare function durationInFrames(): number;
//# sourceMappingURL=animation.d.ts.map