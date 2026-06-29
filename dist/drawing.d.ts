/**
 * Low-level drawing algorithms for FrameBuffer.
 * Bresenham lines, midpoint circles/ellipses, scanline polygon fill, cubic Bézier.
 * @module drawing
 */
import type { Color } from './types.js';
/** Minimal pixel-setting interface so we don't import FrameBuffer circularly. */
interface PixelSurface {
    width: number;
    height: number;
    setPixel(x: number, y: number, color: Color): void;
}
/** Draw a line using Bresenham's algorithm with optional thickness. */
export declare function drawLineBresenham(fb: PixelSurface, x0: number, y0: number, x1: number, y1: number, color: Color, thickness?: number): void;
/** Draw a circle outline using the midpoint algorithm. */
export declare function drawCircleMidpoint(fb: PixelSurface, cx: number, cy: number, radius: number, color: Color): void;
/** Fill a solid circle. */
export declare function fillCircleMidpoint(fb: PixelSurface, cx: number, cy: number, radius: number, color: Color): void;
/** Draw an ellipse outline. */
export declare function drawEllipseMidpoint(fb: PixelSurface, cx: number, cy: number, rx: number, ry: number, color: Color): void;
/** Fill a solid ellipse. */
export declare function fillEllipseMidpoint(fb: PixelSurface, cx: number, cy: number, rx: number, ry: number, color: Color): void;
/** Draw a polygon outline. */
export declare function drawPolygonOutline(fb: PixelSurface, vertices: [number, number][], color: Color): void;
/** Fill a polygon using scanline rasterization. */
export declare function fillPolygonScanline(fb: PixelSurface, vertices: [number, number][], color: Color): void;
/** Draw a cubic Bézier curve by recursive subdivision to line segments. */
export declare function drawBezierCubic(fb: PixelSurface, p0: [number, number], p1: [number, number], p2: [number, number], p3: [number, number], color: Color, thickness?: number): void;
export {};
//# sourceMappingURL=drawing.d.ts.map