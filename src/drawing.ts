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

// ── Bresenham line ──────────────────────────────────────────────────────

/** Draw a line using Bresenham's algorithm with optional thickness. */
export function drawLineBresenham(
  fb: PixelSurface, x0: number, y0: number, x1: number, y1: number,
  color: Color, thickness: number = 1
): void {
  x0 = Math.round(x0); y0 = Math.round(y0);
  x1 = Math.round(x1); y1 = Math.round(y1);

  if (thickness <= 1) {
    bresenham(fb, x0, y0, x1, y1, color);
  } else {
    // Thick line: draw multiple parallel lines offset perpendicular to the main line
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len === 0) { fb.setPixel(x0, y0, color); return; }
    const nx = -dy / len, ny = dx / len;
    const half = (thickness - 1) / 2;
    for (let i = -Math.floor(half); i <= Math.ceil(half); i++) {
      const ox = Math.round(nx * i), oy = Math.round(ny * i);
      bresenham(fb, x0 + ox, y0 + oy, x1 + ox, y1 + oy, color);
    }
  }
}

function bresenham(fb: PixelSurface, x0: number, y0: number, x1: number, y1: number, color: Color): void {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    fb.setPixel(x0, y0, color);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

// ── Midpoint circle ─────────────────────────────────────────────────────

/** Draw a circle outline using the midpoint algorithm. */
export function drawCircleMidpoint(fb: PixelSurface, cx: number, cy: number, radius: number, color: Color): void {
  let x = 0, y = radius, d = 1 - radius;
  while (x <= y) {
    fb.setPixel(cx + x, cy + y, color); fb.setPixel(cx - x, cy + y, color);
    fb.setPixel(cx + x, cy - y, color); fb.setPixel(cx - x, cy - y, color);
    fb.setPixel(cx + y, cy + x, color); fb.setPixel(cx - y, cy + x, color);
    fb.setPixel(cx + y, cy - x, color); fb.setPixel(cx - y, cy - x, color);
    x++;
    if (d < 0) { d += 2 * x + 1; } else { y--; d += 2 * (x - y) + 1; }
  }
}

/** Fill a solid circle. */
export function fillCircleMidpoint(fb: PixelSurface, cx: number, cy: number, radius: number, color: Color): void {
  let x = 0, y = radius, d = 1 - radius;
  while (x <= y) {
    for (let i = cx - x; i <= cx + x; i++) { fb.setPixel(i, cy + y, color); fb.setPixel(i, cy - y, color); }
    for (let i = cx - y; i <= cx + y; i++) { fb.setPixel(i, cy + x, color); fb.setPixel(i, cy - x, color); }
    x++;
    if (d < 0) { d += 2 * x + 1; } else { y--; d += 2 * (x - y) + 1; }
  }
}

// ── Midpoint ellipse ────────────────────────────────────────────────────

/** Draw an ellipse outline. */
export function drawEllipseMidpoint(fb: PixelSurface, cx: number, cy: number, rx: number, ry: number, color: Color): void {
  let x = 0, y = ry;
  const rx2 = rx * rx, ry2 = ry * ry;
  let d1 = ry2 - rx2 * ry + 0.25 * rx2;
  let dx = 2 * ry2 * x, dy = 2 * rx2 * y;
  // Region 1
  while (dx < dy) {
    fb.setPixel(cx + x, cy + y, color); fb.setPixel(cx - x, cy + y, color);
    fb.setPixel(cx + x, cy - y, color); fb.setPixel(cx - x, cy - y, color);
    x++; dx += 2 * ry2;
    if (d1 < 0) { d1 += dx + ry2; } else { y--; dy -= 2 * rx2; d1 += dx - dy + ry2; }
  }
  // Region 2
  let d2 = ry2 * (x + 0.5) * (x + 0.5) + rx2 * (y - 1) * (y - 1) - rx2 * ry2;
  while (y >= 0) {
    fb.setPixel(cx + x, cy + y, color); fb.setPixel(cx - x, cy + y, color);
    fb.setPixel(cx + x, cy - y, color); fb.setPixel(cx - x, cy - y, color);
    y--; dy -= 2 * rx2;
    if (d2 > 0) { d2 += rx2 - dy; } else { x++; dx += 2 * ry2; d2 += dx - dy + rx2; }
  }
}

/** Fill a solid ellipse. */
export function fillEllipseMidpoint(fb: PixelSurface, cx: number, cy: number, rx: number, ry: number, color: Color): void {
  for (let y = -ry; y <= ry; y++) {
    const xSpan = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry)));
    for (let x = cx - xSpan; x <= cx + xSpan; x++) {
      fb.setPixel(x, cy + y, color);
    }
  }
}

// ── Polygon ─────────────────────────────────────────────────────────────

/** Draw a polygon outline. */
export function drawPolygonOutline(fb: PixelSurface, vertices: [number, number][], color: Color): void {
  if (vertices.length < 2) return;
  for (let i = 0; i < vertices.length; i++) {
    const [x0, y0] = vertices[i];
    const [x1, y1] = vertices[(i + 1) % vertices.length];
    drawLineBresenham(fb, x0, y0, x1, y1, color);
  }
}

/** Fill a polygon using scanline rasterization. */
export function fillPolygonScanline(fb: PixelSurface, vertices: [number, number][], color: Color): void {
  if (vertices.length < 3) return;
  let minY = Infinity, maxY = -Infinity;
  for (const [, y] of vertices) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  minY = Math.max(0, Math.floor(minY));
  maxY = Math.min(fb.height - 1, Math.floor(maxY));
  for (let y = minY; y <= maxY; y++) {
    const intersections: number[] = [];
    for (let i = 0; i < vertices.length; i++) {
      const [x0, y0] = vertices[i];
      const [x1, y1] = vertices[(i + 1) % vertices.length];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        const t = (y - y0) / (y1 - y0);
        intersections.push(x0 + t * (x1 - x0));
      }
    }
    intersections.sort((a, b) => a - b);
    for (let i = 0; i < intersections.length - 1; i += 2) {
      const xStart = Math.max(0, Math.ceil(intersections[i]));
      const xEnd = Math.min(fb.width - 1, Math.floor(intersections[i + 1]));
      for (let x = xStart; x <= xEnd; x++) { fb.setPixel(x, y, color); }
    }
  }
}

// ── Cubic Bézier ────────────────────────────────────────────────────────

/** Draw a cubic Bézier curve by recursive subdivision to line segments. */
export function drawBezierCubic(
  fb: PixelSurface,
  p0: [number, number], p1: [number, number],
  p2: [number, number], p3: [number, number],
  color: Color, thickness: number = 1
): void {
  const points = flattenBezier(p0, p1, p2, p3, 0.5);
  for (let i = 0; i < points.length - 1; i++) {
    drawLineBresenham(fb, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], color, thickness);
  }
}

function flattenBezier(
  p0: [number, number], p1: [number, number],
  p2: [number, number], p3: [number, number],
  tolerance: number
): [number, number][] {
  const dist = Math.abs(p0[0] - p3[0]) + Math.abs(p0[1] - p3[1]);
  const ctrl = Math.abs(p0[0] - p1[0]) + Math.abs(p0[1] - p1[1]) +
               Math.abs(p1[0] - p2[0]) + Math.abs(p1[1] - p2[1]) +
               Math.abs(p2[0] - p3[0]) + Math.abs(p2[1] - p3[1]);
  if (ctrl - dist < tolerance) return [p0, p3];
  const m01: [number, number] = [(p0[0]+p1[0])/2, (p0[1]+p1[1])/2];
  const m12: [number, number] = [(p1[0]+p2[0])/2, (p1[1]+p2[1])/2];
  const m23: [number, number] = [(p2[0]+p3[0])/2, (p2[1]+p3[1])/2];
  const m012: [number, number] = [(m01[0]+m12[0])/2, (m01[1]+m12[1])/2];
  const m123: [number, number] = [(m12[0]+m23[0])/2, (m12[1]+m23[1])/2];
  const mid: [number, number] = [(m012[0]+m123[0])/2, (m012[1]+m123[1])/2];
  const left = flattenBezier(p0, m01, m012, mid, tolerance);
  const right = flattenBezier(mid, m123, m23, p3, tolerance);
  return [...left.slice(0, -1), ...right];
}
