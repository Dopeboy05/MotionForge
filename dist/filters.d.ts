/**
 * Per-pixel and kernel-based image filters for FrameBuffer.
 * @module filters
 */
import type { FilterOptions } from './types.js';
interface FilterableSurface {
    width: number;
    height: number;
    data: Uint8ClampedArray;
}
/** Apply a filter in-place to the buffer data. */
export declare function applyFilterToBuffer(fb: FilterableSurface, opts: FilterOptions): void;
export {};
//# sourceMappingURL=filters.d.ts.map