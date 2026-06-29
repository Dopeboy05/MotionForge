/**
 * Bitmap text rendering using opentype.js for TrueType/OpenType fonts.
 * Rasterizes glyph vector outlines into a FrameBuffer via scanline fill.
 * @module text
 */
import opentype from 'opentype.js';
import { readFileSync } from 'node:fs';
import { MotionForgeError } from './types.js';
/** Default sans-serif bitmap font used when no font path is specified. */
let defaultFont = null;
function getFont(fontPath, cache) {
    if (!fontPath) {
        if (defaultFont)
            return defaultFont;
        throw new MotionForgeError('No font specified and no default font loaded. Pass a font path in TextOptions.');
    }
    const cached = cache.get(fontPath);
    if (cached)
        return cached;
    try {
        const buf = readFileSync(fontPath);
        const font = opentype.parse(buf.buffer);
        cache.set(fontPath, font);
        return font;
    }
    catch (e) {
        throw new MotionForgeError(`Failed to load font: ${fontPath} — ${e.message}`);
    }
}
/**
 * Render text into a FrameBuffer surface.
 */
export async function renderText(fb, text, x, y, options, cache) {
    const size = options.size ?? 16;
    const color = options.color ?? { r: 255, g: 255, b: 255, a: 255 };
    const align = options.align ?? 'left';
    const letterSpacing = options.letterSpacing ?? 0;
    const lineHeight = options.lineHeight ?? 1.2;
    const font = getFont(options.font, cache);
    const lines = text.split('\n');
    const lineHeightPx = size * lineHeight;
    for (let li = 0; li < lines.length; li++) {
        const line = lines[li];
        const glyphs = font.stringToGlyphs(line);
        // Calculate line width for alignment
        let lineWidth = 0;
        for (let gi = 0; gi < glyphs.length; gi++) {
            const glyph = glyphs[gi];
            const advanceWidth = (glyph.advanceWidth ?? 0) * (size / font.unitsPerEm);
            lineWidth += advanceWidth + (gi < glyphs.length - 1 ? letterSpacing : 0);
        }
        let cursorX;
        switch (align) {
            case 'center':
                cursorX = x - lineWidth / 2;
                break;
            case 'right':
                cursorX = x - lineWidth;
                break;
            default: cursorX = x;
        }
        const baselineY = y + li * lineHeightPx;
        for (let gi = 0; gi < glyphs.length; gi++) {
            const glyph = glyphs[gi];
            const scale = size / font.unitsPerEm;
            const path = glyph.getPath(cursorX, baselineY, size);
            rasterizePath(fb, path, color);
            const advanceWidth = (glyph.advanceWidth ?? 0) * scale;
            cursorX += advanceWidth + letterSpacing;
        }
    }
}
/**
 * Rasterize an opentype.js Path into the surface using scanline fill.
 */
function rasterizePath(fb, path, color) {
    const commands = path.commands;
    if (commands.length === 0)
        return;
    // Collect all line segments from the path (flatten curves to lines)
    const segments = [];
    let cx = 0, cy = 0, startX = 0, startY = 0;
    for (const cmd of commands) {
        switch (cmd.type) {
            case 'M':
                cx = cmd.x;
                cy = cmd.y;
                startX = cx;
                startY = cy;
                break;
            case 'L':
                segments.push({ x0: cx, y0: cy, x1: cmd.x, y1: cmd.y });
                cx = cmd.x;
                cy = cmd.y;
                break;
            case 'Q': {
                // Flatten quadratic bezier to line segments
                const steps = 8;
                for (let t = 0; t < steps; t++) {
                    const t0 = t / steps, t1 = (t + 1) / steps;
                    const qx0 = quadBez(cx, cmd.x1, cmd.x, t0);
                    const qy0 = quadBez(cy, cmd.y1, cmd.y, t0);
                    const qx1 = quadBez(cx, cmd.x1, cmd.x, t1);
                    const qy1 = quadBez(cy, cmd.y1, cmd.y, t1);
                    segments.push({ x0: qx0, y0: qy0, x1: qx1, y1: qy1 });
                }
                cx = cmd.x;
                cy = cmd.y;
                break;
            }
            case 'C': {
                const steps = 12;
                for (let t = 0; t < steps; t++) {
                    const t0 = t / steps, t1 = (t + 1) / steps;
                    const cx0 = cubicBez(cx, cmd.x1, cmd.x2, cmd.x, t0);
                    const cy0 = cubicBez(cy, cmd.y1, cmd.y2, cmd.y, t0);
                    const cx1 = cubicBez(cx, cmd.x1, cmd.x2, cmd.x, t1);
                    const cy1 = cubicBez(cy, cmd.y1, cmd.y2, cmd.y, t1);
                    segments.push({ x0: cx0, y0: cy0, x1: cx1, y1: cy1 });
                }
                cx = cmd.x;
                cy = cmd.y;
                break;
            }
            case 'Z':
                if (cx !== startX || cy !== startY) {
                    segments.push({ x0: cx, y0: cy, x1: startX, y1: startY });
                }
                cx = startX;
                cy = startY;
                break;
        }
    }
    if (segments.length === 0)
        return;
    // Find bounding box
    let minY = Infinity, maxY = -Infinity;
    for (const s of segments) {
        minY = Math.min(minY, s.y0, s.y1);
        maxY = Math.max(maxY, s.y0, s.y1);
    }
    minY = Math.max(0, Math.floor(minY));
    maxY = Math.min(fb.height - 1, Math.ceil(maxY));
    // Scanline fill
    for (let y = minY; y <= maxY; y++) {
        const scanY = y + 0.5;
        const intersections = [];
        for (const s of segments) {
            if ((s.y0 <= scanY && s.y1 > scanY) || (s.y1 <= scanY && s.y0 > scanY)) {
                const t = (scanY - s.y0) / (s.y1 - s.y0);
                intersections.push(s.x0 + t * (s.x1 - s.x0));
            }
        }
        intersections.sort((a, b) => a - b);
        for (let i = 0; i < intersections.length - 1; i += 2) {
            const xStart = Math.max(0, Math.ceil(intersections[i]));
            const xEnd = Math.min(fb.width - 1, Math.floor(intersections[i + 1]));
            for (let x = xStart; x <= xEnd; x++) {
                fb.setPixelBlend(x, y, color);
            }
        }
    }
}
function quadBez(p0, p1, p2, t) {
    const mt = 1 - t;
    return mt * mt * p0 + 2 * mt * t * p1 + t * t * p2;
}
function cubicBez(p0, p1, p2, p3, t) {
    const mt = 1 - t;
    return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}
//# sourceMappingURL=text.js.map