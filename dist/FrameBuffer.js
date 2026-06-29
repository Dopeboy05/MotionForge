/**
 * RGBA pixel buffer backed by SharedArrayBuffer for zero-copy worker sharing.
 * @module FrameBuffer
 */
import { PNG } from 'pngjs';
import * as jpegJs from 'jpeg-js';
import { MotionForgeError } from './types.js';
import { drawLineBresenham, drawCircleMidpoint, fillCircleMidpoint, drawEllipseMidpoint, fillEllipseMidpoint, drawPolygonOutline, fillPolygonScanline, drawBezierCubic } from './drawing.js';
import { applyFilterToBuffer } from './filters.js';
import { renderText } from './text.js';
/**
 * A CPU-side RGBA pixel buffer suitable for headless rendering.
 *
 * @example
 * const fb = new FrameBuffer(1920, 1080);
 * fb.clear({ r: 0, g: 0, b: 0, a: 255 });
 * fb.fillRect(10, 10, 100, 50, { r: 255, g: 0, b: 0, a: 255 });
 * const png = fb.toPngBuffer();
 */
export class FrameBuffer {
    /** Width in pixels. */
    width;
    /** Height in pixels. */
    height;
    /** Raw RGBA pixel data. */
    data;
    /** Underlying SharedArrayBuffer for worker transfer. */
    buffer;
    static fontCache = new Map();
    /**
     * Create a new FrameBuffer.
     * @param width - Width in pixels (must be > 0).
     * @param height - Height in pixels (must be > 0).
     * @param sharedBuffer - Optional pre-allocated SharedArrayBuffer.
     */
    constructor(width, height, sharedBuffer) {
        if (width <= 0 || height <= 0)
            throw new MotionForgeError(`Invalid dimensions: ${width}x${height}`);
        this.width = Math.floor(width);
        this.height = Math.floor(height);
        const byteLen = this.width * this.height * 4;
        this.buffer = sharedBuffer ?? new SharedArrayBuffer(byteLen);
        if (this.buffer.byteLength < byteLen)
            throw new MotionForgeError('SharedArrayBuffer too small');
        this.data = new Uint8ClampedArray(this.buffer);
    }
    // ── Pixel access ──────────────────────────────────────────────────────
    /** Set a single pixel. Out-of-bounds calls are silently ignored. */
    setPixel(x, y, color) {
        x = Math.floor(x);
        y = Math.floor(y);
        if (x < 0 || x >= this.width || y < 0 || y >= this.height)
            return;
        const i = (y * this.width + x) * 4;
        this.data[i] = color.r;
        this.data[i + 1] = color.g;
        this.data[i + 2] = color.b;
        this.data[i + 3] = color.a;
    }
    /** Get a single pixel. Returns transparent black for out-of-bounds. */
    getPixel(x, y) {
        x = Math.floor(x);
        y = Math.floor(y);
        if (x < 0 || x >= this.width || y < 0 || y >= this.height)
            return { r: 0, g: 0, b: 0, a: 0 };
        const i = (y * this.width + x) * 4;
        return { r: this.data[i], g: this.data[i + 1], b: this.data[i + 2], a: this.data[i + 3] };
    }
    /** Set pixel with alpha blending over existing color. */
    setPixelBlend(x, y, color) {
        x = Math.floor(x);
        y = Math.floor(y);
        if (x < 0 || x >= this.width || y < 0 || y >= this.height)
            return;
        const i = (y * this.width + x) * 4;
        const srcA = color.a / 255;
        const dstA = this.data[i + 3] / 255;
        const outA = srcA + dstA * (1 - srcA);
        if (outA === 0) {
            this.data[i] = this.data[i + 1] = this.data[i + 2] = this.data[i + 3] = 0;
            return;
        }
        this.data[i] = Math.round((color.r * srcA + this.data[i] * dstA * (1 - srcA)) / outA);
        this.data[i + 1] = Math.round((color.g * srcA + this.data[i + 1] * dstA * (1 - srcA)) / outA);
        this.data[i + 2] = Math.round((color.b * srcA + this.data[i + 2] * dstA * (1 - srcA)) / outA);
        this.data[i + 3] = Math.round(outA * 255);
    }
    // ── Fill / clear ─────────────────────────────────────────────────────
    /** Fill the entire buffer with a single color. */
    clear(color) {
        for (let i = 0; i < this.data.length; i += 4) {
            this.data[i] = color.r;
            this.data[i + 1] = color.g;
            this.data[i + 2] = color.b;
            this.data[i + 3] = color.a;
        }
    }
    // ── Rectangles ────────────────────────────────────────────────────────
    /** Fill a solid rectangle. */
    fillRect(x, y, w, h, color) {
        const x0 = Math.max(0, Math.floor(x));
        const y0 = Math.max(0, Math.floor(y));
        const x1 = Math.min(this.width, Math.floor(x + w));
        const y1 = Math.min(this.height, Math.floor(y + h));
        for (let py = y0; py < y1; py++) {
            for (let px = x0; px < x1; px++) {
                const i = (py * this.width + px) * 4;
                this.data[i] = color.r;
                this.data[i + 1] = color.g;
                this.data[i + 2] = color.b;
                this.data[i + 3] = color.a;
            }
        }
    }
    /** Draw a rectangle outline with 1px stroke. */
    drawRect(x, y, w, h, color) {
        for (let px = x; px < x + w; px++) {
            this.setPixel(px, y, color);
            this.setPixel(px, y + h - 1, color);
        }
        for (let py = y; py < y + h; py++) {
            this.setPixel(x, py, color);
            this.setPixel(x + w - 1, py, color);
        }
    }
    /** Draw a rectangle with rounded corners (outline). */
    drawRoundedRect(x, y, w, h, radius, color) {
        const r = Math.min(radius, Math.floor(w / 2), Math.floor(h / 2));
        // Top/bottom edges
        for (let px = x + r; px < x + w - r; px++) {
            this.setPixel(px, y, color);
            this.setPixel(px, y + h - 1, color);
        }
        // Left/right edges
        for (let py = y + r; py < y + h - r; py++) {
            this.setPixel(x, py, color);
            this.setPixel(x + w - 1, py, color);
        }
        // Corners via midpoint circle
        this._roundedCorners(x, y, w, h, r, color, false);
    }
    /** Fill a rectangle with rounded corners. */
    fillRoundedRect(x, y, w, h, radius, color) {
        const r = Math.min(radius, Math.floor(w / 2), Math.floor(h / 2));
        // Fill center
        this.fillRect(x + r, y, w - 2 * r, h, color);
        // Fill left/right strips
        this.fillRect(x, y + r, r, h - 2 * r, color);
        this.fillRect(x + w - r, y + r, r, h - 2 * r, color);
        // Fill corners
        this._roundedCorners(x, y, w, h, r, color, true);
    }
    _roundedCorners(x, y, w, h, r, color, fill) {
        const cx = [x + r, x + w - 1 - r, x + w - 1 - r, x + r];
        const cy = [y + r, y + r, y + h - 1 - r, y + h - 1 - r];
        let px = 0, py = r, d = 1 - r;
        while (px <= py) {
            if (fill) {
                for (let fx = 0; fx <= px; fx++) {
                    this._setCornerPixels(cx, cy, fx, py, color);
                }
                for (let fx = 0; fx <= py; fx++) {
                    this._setCornerPixels(cx, cy, fx, px, color);
                }
            }
            else {
                this._setCornerPixels(cx, cy, px, py, color);
                if (px !== py)
                    this._setCornerPixels(cx, cy, py, px, color);
            }
            px++;
            if (d < 0) {
                d += 2 * px + 1;
            }
            else {
                py--;
                d += 2 * (px - py) + 1;
            }
        }
    }
    _setCornerPixels(cx, cy, dx, dy, color) {
        this.setPixel(cx[0] - dx, cy[0] - dy, color); // top-left
        this.setPixel(cx[1] + dx, cy[1] - dy, color); // top-right
        this.setPixel(cx[2] + dx, cy[2] + dy, color); // bottom-right
        this.setPixel(cx[3] - dx, cy[3] + dy, color); // bottom-left
    }
    // ── Lines, circles, ellipses, polygons, bezier ────────────────────────
    /** Draw a line using Bresenham's algorithm. */
    drawLine(x0, y0, x1, y1, color, thickness = 1) {
        drawLineBresenham(this, x0, y0, x1, y1, color, thickness);
    }
    /** Draw a circle outline using the midpoint algorithm. */
    drawCircle(cx, cy, radius, color) {
        drawCircleMidpoint(this, cx, cy, radius, color);
    }
    /** Fill a solid circle. */
    fillCircle(cx, cy, radius, color) {
        fillCircleMidpoint(this, cx, cy, radius, color);
    }
    /** Draw an ellipse outline. */
    drawEllipse(cx, cy, rx, ry, color) {
        drawEllipseMidpoint(this, cx, cy, rx, ry, color);
    }
    /** Fill a solid ellipse. */
    fillEllipse(cx, cy, rx, ry, color) {
        fillEllipseMidpoint(this, cx, cy, rx, ry, color);
    }
    /** Draw a polygon outline from a list of [x, y] vertices. */
    drawPolygon(vertices, color) {
        drawPolygonOutline(this, vertices, color);
    }
    /** Fill a polygon using scanline rasterization. */
    fillPolygon(vertices, color) {
        fillPolygonScanline(this, vertices, color);
    }
    /** Draw a cubic Bézier curve. */
    drawBezier(p0, p1, p2, p3, color, thickness = 1) {
        drawBezierCubic(this, p0, p1, p2, p3, color, thickness);
    }
    // ── Compositing ───────────────────────────────────────────────────────
    /** Blit (copy) another FrameBuffer onto this one with optional alpha. */
    blitImage(src, x, y, width, height, alpha = 1) {
        const sw = width ?? src.width;
        const sh = height ?? src.height;
        for (let sy = 0; sy < sh && sy < src.height; sy++) {
            for (let sx = 0; sx < sw && sx < src.width; sx++) {
                const c = src.getPixel(sx, sy);
                if (alpha < 1)
                    c.a = Math.round(c.a * alpha);
                if (c.a > 0)
                    this.setPixelBlend(x + sx, y + sy, c);
            }
        }
    }
    /** Copy a region from src to a destination position on this buffer. */
    blitImageRegion(src, srcX, srcY, srcW, srcH, dstX, dstY) {
        for (let dy = 0; dy < srcH; dy++) {
            for (let dx = 0; dx < srcW; dx++) {
                const c = src.getPixel(srcX + dx, srcY + dy);
                if (c.a > 0)
                    this.setPixelBlend(dstX + dx, dstY + dy, c);
            }
        }
    }
    /** Composite another buffer onto this one using a blend mode. */
    alphaComposite(other, mode) {
        const len = Math.min(this.data.length, other.data.length);
        for (let i = 0; i < len; i += 4) {
            const sr = other.data[i], sg = other.data[i + 1], sb = other.data[i + 2], sa = other.data[i + 3];
            const dr = this.data[i], dg = this.data[i + 1], db = this.data[i + 2], da = this.data[i + 3];
            const srcA = sa / 255, dstA = da / 255;
            let rr, rg, rb;
            switch (mode) {
                case 'normal':
                    rr = sr;
                    rg = sg;
                    rb = sb;
                    break;
                case 'multiply':
                    rr = sr * dr / 255;
                    rg = sg * dg / 255;
                    rb = sb * db / 255;
                    break;
                case 'screen':
                    rr = sr + dr - sr * dr / 255;
                    rg = sg + dg - sg * dg / 255;
                    rb = sb + db - sb * db / 255;
                    break;
                case 'overlay':
                    rr = dr < 128 ? 2 * sr * dr / 255 : 255 - 2 * (255 - sr) * (255 - dr) / 255;
                    rg = dg < 128 ? 2 * sg * dg / 255 : 255 - 2 * (255 - sg) * (255 - dg) / 255;
                    rb = db < 128 ? 2 * sb * db / 255 : 255 - 2 * (255 - sb) * (255 - db) / 255;
                    break;
                case 'add':
                    rr = Math.min(255, sr + dr);
                    rg = Math.min(255, sg + dg);
                    rb = Math.min(255, sb + db);
                    break;
                case 'subtract':
                    rr = Math.max(0, dr - sr);
                    rg = Math.max(0, dg - sg);
                    rb = Math.max(0, db - sb);
                    break;
                default:
                    rr = sr;
                    rg = sg;
                    rb = sb;
            }
            const outA = srcA + dstA * (1 - srcA);
            if (outA === 0) {
                this.data[i] = this.data[i + 1] = this.data[i + 2] = this.data[i + 3] = 0;
                continue;
            }
            this.data[i] = Math.round((rr * srcA + dr * dstA * (1 - srcA)) / outA);
            this.data[i + 1] = Math.round((rg * srcA + dg * dstA * (1 - srcA)) / outA);
            this.data[i + 2] = Math.round((rb * srcA + db * dstA * (1 - srcA)) / outA);
            this.data[i + 3] = Math.round(outA * 255);
        }
    }
    // ── Text ──────────────────────────────────────────────────────────────
    /** Render text into the buffer using a TrueType/OpenType font. */
    async drawText(text, x, y, options = {}) {
        await renderText(this, text, x, y, options, FrameBuffer.fontCache);
    }
    // ── Filters ───────────────────────────────────────────────────────────
    /** Apply a per-pixel or kernel filter in-place. */
    applyFilter(filter) {
        const opts = typeof filter === 'string' ? { type: filter } : filter;
        applyFilterToBuffer(this, opts);
    }
    // ── Export ─────────────────────────────────────────────────────────────
    /** Encode the buffer as a PNG. Fastest settings (filterType 0, no interlace). */
    toPngBuffer() {
        const png = new PNG({ width: this.width, height: this.height, filterType: 0 });
        Buffer.from(this.data.buffer, this.data.byteOffset, this.data.byteLength).copy(png.data);
        return PNG.sync.write(png);
    }
    /** Encode the buffer as JPEG with the given quality (1–100). */
    toJpegBuffer(quality = 80) {
        const raw = { data: Buffer.from(this.data.buffer, this.data.byteOffset, this.data.byteLength), width: this.width, height: this.height };
        const encoded = jpegJs.encode(raw, quality);
        return encoded.data;
    }
    // ── Resize ────────────────────────────────────────────────────────────
    /** Resize to new dimensions, returning a new FrameBuffer. */
    resize(newWidth, newHeight, algorithm = 'bilinear') {
        const dst = new FrameBuffer(newWidth, newHeight);
        const xRatio = this.width / newWidth;
        const yRatio = this.height / newHeight;
        for (let y = 0; y < newHeight; y++) {
            for (let x = 0; x < newWidth; x++) {
                const srcX = x * xRatio;
                const srcY = y * yRatio;
                let c;
                switch (algorithm) {
                    case 'nearest':
                        c = this.getPixel(Math.floor(srcX), Math.floor(srcY));
                        break;
                    case 'bilinear':
                        c = this._bilinearSample(srcX, srcY);
                        break;
                    case 'bicubic':
                        c = this._bicubicSample(srcX, srcY);
                        break;
                    default: c = this.getPixel(Math.floor(srcX), Math.floor(srcY));
                }
                dst.setPixel(x, y, c);
            }
        }
        return dst;
    }
    _bilinearSample(sx, sy) {
        const x0 = Math.floor(sx), y0 = Math.floor(sy);
        const x1 = Math.min(x0 + 1, this.width - 1), y1 = Math.min(y0 + 1, this.height - 1);
        const fx = sx - x0, fy = sy - y0;
        const c00 = this.getPixel(x0, y0), c10 = this.getPixel(x1, y0);
        const c01 = this.getPixel(x0, y1), c11 = this.getPixel(x1, y1);
        const lerp = (a, b, t) => a + (b - a) * t;
        return {
            r: Math.round(lerp(lerp(c00.r, c10.r, fx), lerp(c01.r, c11.r, fx), fy)),
            g: Math.round(lerp(lerp(c00.g, c10.g, fx), lerp(c01.g, c11.g, fx), fy)),
            b: Math.round(lerp(lerp(c00.b, c10.b, fx), lerp(c01.b, c11.b, fx), fy)),
            a: Math.round(lerp(lerp(c00.a, c10.a, fx), lerp(c01.a, c11.a, fx), fy)),
        };
    }
    _bicubicSample(sx, sy) {
        const ix = Math.floor(sx), iy = Math.floor(sy);
        const fx = sx - ix, fy = sy - iy;
        const cubic = (p0, p1, p2, p3, t) => {
            const a = -0.5 * p0 + 1.5 * p1 - 1.5 * p2 + 0.5 * p3;
            const b = p0 - 2.5 * p1 + 2 * p2 - 0.5 * p3;
            const c = -0.5 * p0 + 0.5 * p2;
            return a * t * t * t + b * t * t + c * t + p1;
        };
        const channels = [0, 0, 0, 0];
        for (let m = -1; m <= 2; m++) {
            const row = [];
            for (let n = -1; n <= 2; n++) {
                row.push(this.getPixel(Math.max(0, Math.min(this.width - 1, ix + n)), Math.max(0, Math.min(this.height - 1, iy + m))));
            }
            channels[0] += cubic(row[0].r, row[1].r, row[2].r, row[3].r, fx) * this._cubicWeight(fy, m);
            channels[1] += cubic(row[0].g, row[1].g, row[2].g, row[3].g, fx) * this._cubicWeight(fy, m);
            channels[2] += cubic(row[0].b, row[1].b, row[2].b, row[3].b, fx) * this._cubicWeight(fy, m);
            channels[3] += cubic(row[0].a, row[1].a, row[2].a, row[3].a, fx) * this._cubicWeight(fy, m);
        }
        const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
        return { r: clamp(channels[0]), g: clamp(channels[1]), b: clamp(channels[2]), a: clamp(channels[3]) };
    }
    _cubicWeight(t, offset) {
        // Simple weight for row interpolation based on offset (-1,0,1,2)
        const weights = [-1, 0, 1, 2];
        const idx = weights.indexOf(offset);
        // Use cubic interpolation weight
        const cubic = (p0, p1, p2, p3, tt) => {
            const a = -0.5 * p0 + 1.5 * p1 - 1.5 * p2 + 0.5 * p3;
            const b = p0 - 2.5 * p1 + 2 * p2 - 0.5 * p3;
            const c = -0.5 * p0 + 0.5 * p2;
            return a * tt * tt * tt + b * tt * tt + c * tt + p1;
        };
        const w = [0, 0, 0, 0];
        w[idx] = 1;
        return cubic(w[0], w[1], w[2], w[3], t);
    }
    // ── Utility ───────────────────────────────────────────────────────────
    /** Create an independent copy of this buffer. */
    clone() {
        const fb = new FrameBuffer(this.width, this.height);
        fb.data.set(this.data);
        return fb;
    }
    /** Returns the percentage (0–100) of pixels that differ from another buffer. */
    diff(other) {
        if (this.width !== other.width || this.height !== other.height)
            return 100;
        let changed = 0;
        const total = this.width * this.height;
        for (let i = 0; i < this.data.length; i += 4) {
            if (this.data[i] !== other.data[i] || this.data[i + 1] !== other.data[i + 1] ||
                this.data[i + 2] !== other.data[i + 2] || this.data[i + 3] !== other.data[i + 3]) {
                changed++;
            }
        }
        return (changed / total) * 100;
    }
    /** Create a FrameBuffer from raw PNG data. */
    static fromPngBuffer(pngData) {
        const png = PNG.sync.read(pngData);
        const fb = new FrameBuffer(png.width, png.height);
        png.data.copy(Buffer.from(fb.data.buffer, fb.data.byteOffset, fb.data.byteLength));
        return fb;
    }
}
//# sourceMappingURL=FrameBuffer.js.map