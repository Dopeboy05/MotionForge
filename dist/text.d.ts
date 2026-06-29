/**
 * Bitmap text rendering using opentype.js for TrueType/OpenType fonts.
 * Rasterizes glyph vector outlines into a FrameBuffer via scanline fill.
 * @module text
 */
import opentype from 'opentype.js';
import type { Color, TextOptions } from './types.js';
interface TextSurface {
    setPixelBlend(x: number, y: number, color: Color): void;
    width: number;
    height: number;
}
/** Font cache: path → parsed opentype.Font */
export type FontCache = Map<string, opentype.Font>;
/**
 * Render text into a FrameBuffer surface.
 */
export declare function renderText(fb: TextSurface, text: string, x: number, y: number, options: TextOptions, cache: FontCache): Promise<void>;
export {};
//# sourceMappingURL=text.d.ts.map