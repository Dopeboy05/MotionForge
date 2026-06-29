import type { Color, BlendMode, FilterType, FilterOptions, TextOptions, ResizeAlgorithm } from './types.js';
export { Color, BlendMode, FilterType, FilterOptions, TextOptions, ResizeAlgorithm };
/**
 * A CPU-side RGBA pixel buffer suitable for headless rendering.
 *
 * @example
 * const fb = new FrameBuffer(1920, 1080);
 * fb.clear({ r: 0, g: 0, b: 0, a: 255 });
 * fb.fillRect(10, 10, 100, 50, { r: 255, g: 0, b: 0, a: 255 });
 * const png = fb.toPngBuffer();
 */
export declare class FrameBuffer {
    /** Width in pixels. */
    readonly width: number;
    /** Height in pixels. */
    readonly height: number;
    /** Raw RGBA pixel data. */
    readonly data: Uint8ClampedArray;
    /** Underlying SharedArrayBuffer for worker transfer. */
    readonly buffer: SharedArrayBuffer;
    private static fontCache;
    /**
     * Create a new FrameBuffer.
     * @param width - Width in pixels (must be > 0).
     * @param height - Height in pixels (must be > 0).
     * @param sharedBuffer - Optional pre-allocated SharedArrayBuffer.
     */
    constructor(width: number, height: number, sharedBuffer?: SharedArrayBuffer);
    /** Set a single pixel. Out-of-bounds calls are silently ignored. */
    setPixel(x: number, y: number, color: Color): void;
    /** Get a single pixel. Returns transparent black for out-of-bounds. */
    getPixel(x: number, y: number): Color;
    /** Set pixel with alpha blending over existing color. */
    setPixelBlend(x: number, y: number, color: Color): void;
    /** Fill the entire buffer with a single color. */
    clear(color: Color): void;
    /** Fill a solid rectangle. */
    fillRect(x: number, y: number, w: number, h: number, color: Color): void;
    /** Draw a rectangle outline with 1px stroke. */
    drawRect(x: number, y: number, w: number, h: number, color: Color): void;
    /** Draw a rectangle with rounded corners (outline). */
    drawRoundedRect(x: number, y: number, w: number, h: number, radius: number, color: Color): void;
    /** Fill a rectangle with rounded corners. */
    fillRoundedRect(x: number, y: number, w: number, h: number, radius: number, color: Color): void;
    private _roundedCorners;
    private _setCornerPixels;
    /** Draw a line using Bresenham's algorithm. */
    drawLine(x0: number, y0: number, x1: number, y1: number, color: Color, thickness?: number): void;
    /** Draw a circle outline using the midpoint algorithm. */
    drawCircle(cx: number, cy: number, radius: number, color: Color): void;
    /** Fill a solid circle. */
    fillCircle(cx: number, cy: number, radius: number, color: Color): void;
    /** Draw an ellipse outline. */
    drawEllipse(cx: number, cy: number, rx: number, ry: number, color: Color): void;
    /** Fill a solid ellipse. */
    fillEllipse(cx: number, cy: number, rx: number, ry: number, color: Color): void;
    /** Draw a polygon outline from a list of [x, y] vertices. */
    drawPolygon(vertices: [number, number][], color: Color): void;
    /** Fill a polygon using scanline rasterization. */
    fillPolygon(vertices: [number, number][], color: Color): void;
    /** Draw a cubic Bézier curve. */
    drawBezier(p0: [number, number], p1: [number, number], p2: [number, number], p3: [number, number], color: Color, thickness?: number): void;
    /** Blit (copy) another FrameBuffer onto this one with optional alpha. */
    blitImage(src: FrameBuffer, x: number, y: number, width?: number, height?: number, alpha?: number): void;
    /** Copy a region from src to a destination position on this buffer. */
    blitImageRegion(src: FrameBuffer, srcX: number, srcY: number, srcW: number, srcH: number, dstX: number, dstY: number): void;
    /** Composite another buffer onto this one using a blend mode. */
    alphaComposite(other: FrameBuffer, mode: BlendMode): void;
    /** Render text into the buffer using a TrueType/OpenType font. */
    drawText(text: string, x: number, y: number, options?: TextOptions): Promise<void>;
    /** Apply a per-pixel or kernel filter in-place. */
    applyFilter(filter: FilterType | FilterOptions): void;
    /** Encode the buffer as a PNG. Fastest settings (filterType 0, no interlace). */
    toPngBuffer(): Buffer;
    /** Encode the buffer as JPEG with the given quality (1–100). */
    toJpegBuffer(quality?: number): Buffer;
    /** Resize to new dimensions, returning a new FrameBuffer. */
    resize(newWidth: number, newHeight: number, algorithm?: ResizeAlgorithm): FrameBuffer;
    private _bilinearSample;
    private _bicubicSample;
    private _cubicWeight;
    /** Create an independent copy of this buffer. */
    clone(): FrameBuffer;
    /** Returns the percentage (0–100) of pixels that differ from another buffer. */
    diff(other: FrameBuffer): number;
    /** Create a FrameBuffer from raw PNG data. */
    static fromPngBuffer(pngData: Buffer): FrameBuffer;
}
//# sourceMappingURL=FrameBuffer.d.ts.map