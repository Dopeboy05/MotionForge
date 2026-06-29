import { Composition } from './Composition.js';
/**
 * Options for the WorkerPool.
 */
export interface WorkerPoolOptions {
    /** Number of concurrent render slots. Default: CPU cores - 1. */
    concurrency?: number;
}
/**
 * Rendered frame result.
 */
export interface RenderedFrame {
    /** Frame number. */
    frame: number;
    /** Raw RGBA buffer. */
    data: Buffer;
}
/**
 * Manages parallel frame rendering using batched concurrency.
 *
 * Since layer render functions are closures that can't cross
 * worker thread boundaries, we use main-thread parallelism
 * via Promise.all with configurable batch sizes.
 *
 * @example
 * const pool = new WorkerPool({ concurrency: 4 });
 * const frames = await pool.renderBatch(composition, 0, 29);
 */
export declare class WorkerPool {
    private concurrency;
    constructor(options?: WorkerPoolOptions);
    /**
     * Render a batch of frames in parallel using Promise.all.
     *
     * Frames are split into batches of `concurrency` size and
     * rendered concurrently within each batch.
     *
     * @param composition - The Composition to render.
     * @param startFrame - First frame (inclusive).
     * @param endFrame - Last frame (inclusive).
     * @param onFrame - Callback for each completed frame.
     * @returns Array of rendered frames in order.
     */
    renderBatch(composition: Composition, startFrame: number, endFrame: number, onFrame?: (frame: number, total: number) => void): Promise<RenderedFrame[]>;
    /**
     * Render frames as an async generator, yielding each batch.
     * This allows streaming frames to ffmpeg as they complete.
     *
     * @param composition - The Composition to render.
     * @param startFrame - First frame (inclusive).
     * @param endFrame - Last frame (inclusive).
     */
    renderStream(composition: Composition, startFrame: number, endFrame: number): AsyncGenerator<RenderedFrame>;
    /**
     * Get the configured concurrency level.
     */
    getConcurrency(): number;
}
//# sourceMappingURL=WorkerPool.d.ts.map