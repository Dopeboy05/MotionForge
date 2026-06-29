import { Composition } from './Composition.js';
/**
 * Options for the render pipeline.
 *
 * @example
 * await renderer.render(composition, {
 *   output: './output.mp4',
 *   codec: 'libx264',
 *   quality: 23,
 *   onProgress: (p) => console.log(`${p.percent}%`),
 * });
 */
export interface RenderOptions {
    /** Output file path. */
    output: string;
    /** First frame to render (0-based). Default 0. */
    startFrame?: number;
    /** Last frame to render (inclusive). Default last frame. */
    endFrame?: number;
    /** Video codec. Default 'libx264'. */
    codec?: 'libx264' | 'libx265' | 'libvpx-vp9' | 'prores' | 'gif';
    /** Quality (CRF for x264/x265, 0–51). Default 23. */
    quality?: number;
    /** Pixel format. Default 'yuv420p' for MP4. */
    pixelFormat?: string;
    /** Number of parallel frame render workers. Default CPU cores - 1. */
    concurrency?: number;
    /** Progress callback. */
    onProgress?: (progress: RenderProgress) => void;
    /** Directory for temp files. Default system temp. */
    tempDir?: string;
    /** Keep temporary files after render. Default false. */
    keepTempFiles?: boolean;
    /** Lower quality for fast previews. Default false. */
    preview?: boolean;
    /** Scale factor (e.g. 0.5 for half resolution). Default 1. */
    scale?: number;
    /** Output format override: 'mp4' | 'webm' | 'gif' | 'png-sequence'. */
    format?: string;
}
/**
 * Progress information emitted during rendering.
 */
export interface RenderProgress {
    /** Number of frames rendered so far. */
    framesRendered: number;
    /** Total frames to render. */
    totalFrames: number;
    /** Completion percentage 0–100. */
    percent: number;
    /** Current render speed in frames per second. */
    fps: number;
    /** Estimated seconds remaining. */
    eta: number;
    /** Current pipeline stage. */
    stage: 'frames' | 'encoding' | 'cleanup';
}
/**
 * Orchestrates frame rendering and video encoding.
 *
 * @example
 * const renderer = new Renderer();
 * await renderer.render(comp, { output: './video.mp4' });
 */
export declare class Renderer {
    /**
     * Render a composition to a video file.
     *
     * Frames are rendered sequentially (or in batches) and piped directly
     * to ffmpeg's stdin as raw RGBA data, avoiding disk I/O for frame images.
     *
     * @param composition - The Composition to render.
     * @param options - Render configuration.
     */
    render(composition: Composition, options: RenderOptions): Promise<void>;
    /**
     * Render a single frame to a PNG file.
     *
     * @param composition - The Composition.
     * @param frameNumber - Frame to render.
     * @param outputPath - Output PNG file path.
     * @param scale - Optional scale factor.
     */
    renderStill(composition: Composition, frameNumber: number, outputPath: string, scale?: number): Promise<void>;
    /**
     * Render a composition using parallel frame batching for multi-core speedup.
     *
     * Uses WorkerPool to render frames in batches of `concurrency` size,
     * then streams them to ffmpeg in order.
     *
     * @param composition - The Composition to render.
     * @param options - Render configuration (concurrency controls batch size).
     */
    renderParallel(composition: Composition, options: RenderOptions): Promise<void>;
    private inferFormat;
    private buildFfmpegArgs;
    private renderImageSequence;
}
//# sourceMappingURL=Renderer.d.ts.map