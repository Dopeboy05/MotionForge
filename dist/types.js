/**
 * Core type definitions for the MotionForge framework.
 *
 * All public types are exported from this module and re-exported
 * from the package root for consumer convenience.
 *
 * @module types
 */
// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------
/**
 * Base error class for all MotionForge errors.
 * Every public method that can fail throws a subclass of this rather than
 * a plain Error, so consumers can pattern-match with `instanceof`.
 *
 * @example
 * try {
 *   fb.setPixel(-1, -1, color);
 * } catch (e) {
 *   if (e instanceof MotionForgeError) { ... }
 * }
 */
export class MotionForgeError extends Error {
    constructor(message) {
        super(message);
        this.name = 'MotionForgeError';
    }
}
/**
 * Thrown when a drawing operation or coordinate is out of bounds.
 */
export class BoundsError extends MotionForgeError {
    constructor(message) {
        super(message);
        this.name = 'BoundsError';
    }
}
/**
 * Thrown when an asset cannot be loaded or is in an unsupported format.
 */
export class AssetError extends MotionForgeError {
    constructor(message) {
        super(message);
        this.name = 'AssetError';
    }
}
/**
 * Thrown when the render pipeline encounters a fatal error.
 */
export class RenderError extends MotionForgeError {
    constructor(message) {
        super(message);
        this.name = 'RenderError';
    }
}
//# sourceMappingURL=types.js.map