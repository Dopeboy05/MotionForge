/**
 * Core type definitions for the MotionForge framework.
 *
 * All public types are exported from this module and re-exported
 * from the package root for consumer convenience.
 *
 * @module types
 */
/**
 * An RGBA color with each channel in the 0–255 range.
 *
 * @example
 * const red: Color = { r: 255, g: 0, b: 0, a: 255 };
 */
export interface Color {
    /** Red channel (0–255). */
    r: number;
    /** Green channel (0–255). */
    g: number;
    /** Blue channel (0–255). */
    b: number;
    /** Alpha channel (0–255). 255 = fully opaque. */
    a: number;
}
/**
 * Porter-Duff composite / blend modes supported by
 * {@link FrameBuffer.alphaComposite}.
 */
export type BlendMode = 'normal' | 'multiply' | 'screen' | 'overlay' | 'add' | 'subtract';
/**
 * Per-pixel (or kernel-based) filter types supported by
 * {@link FrameBuffer.applyFilter}.
 */
export type FilterType = 'blur' | 'sharpen' | 'grayscale' | 'sepia' | 'invert' | 'brightness' | 'contrast' | 'saturation' | 'hue-rotate' | 'vignette';
/**
 * Options for {@link FrameBuffer.drawText}.
 */
export interface TextOptions {
    /** Path to a .ttf or .otf font file, or a preloaded font object. */
    font?: string;
    /** Font size in pixels. Default 16. */
    size?: number;
    /** Text color. Default white (255,255,255,255). */
    color?: Color;
    /** Horizontal alignment relative to the x coordinate. */
    align?: 'left' | 'center' | 'right';
    /** Extra spacing between characters in pixels. Default 0. */
    letterSpacing?: number;
    /** Line height multiplier. Default 1.2. */
    lineHeight?: number;
}
/**
 * Interpolation algorithm used by {@link FrameBuffer.resize}.
 */
export type ResizeAlgorithm = 'nearest' | 'bilinear' | 'bicubic';
/**
 * Extended options for filters that need a parameter (brightness, contrast, etc.).
 */
export interface FilterOptions {
    /** Filter type to apply. */
    type: FilterType;
    /** Numeric intensity / amount. Interpretation varies by filter type.
     *  - brightness: 1.0 = no change, 0.5 = half, 2.0 = double
     *  - contrast: 1.0 = no change
     *  - saturation: 1.0 = no change, 0 = grayscale
     *  - hue-rotate: degrees (0–360)
     *  - blur / sharpen: kernel radius (default 1)
     *  - others: ignored
     */
    amount?: number;
}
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
export declare class MotionForgeError extends Error {
    constructor(message: string);
}
/**
 * Thrown when a drawing operation or coordinate is out of bounds.
 */
export declare class BoundsError extends MotionForgeError {
    constructor(message: string);
}
/**
 * Thrown when an asset cannot be loaded or is in an unsupported format.
 */
export declare class AssetError extends MotionForgeError {
    constructor(message: string);
}
/**
 * Thrown when the render pipeline encounters a fatal error.
 */
export declare class RenderError extends MotionForgeError {
    constructor(message: string);
}
//# sourceMappingURL=types.d.ts.map