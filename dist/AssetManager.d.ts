import opentype from 'opentype.js';
import { FrameBuffer } from './FrameBuffer.js';
/**
 * Options for configuring the AssetManager.
 *
 * @example
 * const assets = new AssetManager({ maxCacheMB: 256 });
 */
export interface AssetManagerOptions {
    /** Maximum memory for the video frame LRU cache in MB. Default 512. */
    maxCacheMB?: number;
}
/**
 * Audio track metadata returned by {@link AssetManager.getAudioMeta}.
 */
export interface AudioMeta {
    /** Path to the audio file. */
    path: string;
    /** File size in bytes. */
    sizeBytes: number;
}
/**
 * Manages loading and caching of all external resources.
 *
 * @example
 * const assets = new AssetManager();
 * await assets.preload(['./assets/logo.png', './assets/music.mp3']);
 * const img = await assets.getImage('./assets/logo.png');
 * const font = await assets.getFont('./fonts/Inter.ttf');
 */
export declare class AssetManager {
    private imageCache;
    private fontCache;
    private audioMetaCache;
    private rawFileCache;
    private videoFrameCache;
    /**
     * Create a new AssetManager.
     * @param options - Configuration options.
     */
    constructor(options?: AssetManagerOptions);
    /**
     * Preload multiple assets in parallel. Caches all results.
     *
     * @param paths - Array of file paths to preload.
     *
     * @example
     * await assets.preload(['./logo.png', './font.ttf', './music.mp3']);
     */
    preload(paths: string[]): Promise<void>;
    /**
     * Load an image and return it as a FrameBuffer. Supports PNG, JPEG.
     * Results are cached after first load.
     *
     * @param path - Path to the image file.
     * @returns FrameBuffer containing the image data.
     *
     * @example
     * const img = await assets.getImage('./assets/logo.png');
     * fb.blitImage(img, 100, 100);
     */
    getImage(path: string): Promise<FrameBuffer>;
    /**
     * Get a specific frame from a video file at the given time.
     * Uses LRU cache with configurable memory limit.
     *
     * NOTE: Requires ffmpeg to be installed on the system.
     * This is a placeholder that throws until ffmpeg integration is added in Phase 5.
     *
     * @param path - Path to the video file.
     * @param timeSeconds - Time position in seconds.
     * @returns FrameBuffer of the decoded video frame.
     */
    getVideoFrame(path: string, timeSeconds: number): Promise<FrameBuffer>;
    /**
     * Load a TrueType or OpenType font. Cached after first load.
     *
     * @param path - Path to the .ttf or .otf file.
     * @returns Parsed opentype.js Font object.
     *
     * @example
     * const font = await assets.getFont('./fonts/Inter.ttf');
     */
    getFont(path: string): Promise<opentype.Font>;
    /**
     * Load audio metadata (path, file size). The actual audio data is passed
     * directly to ffmpeg at encode time — never loaded into JS memory.
     *
     * @param path - Path to the audio file.
     * @returns Audio metadata object.
     *
     * @example
     * const meta = await assets.getAudioMeta('./music.mp3');
     */
    getAudioMeta(path: string): Promise<AudioMeta>;
    /**
     * Load any file as a raw Buffer. Cached after first load.
     *
     * @param path - Path to the file.
     * @returns Buffer of file contents.
     */
    getRawFile(path: string): Promise<Buffer>;
    /**
     * Clear all caches. Useful when switching compositions.
     */
    clearAll(): void;
    /**
     * Get the number of cached images.
     */
    get imageCacheSize(): number;
    /**
     * Get the number of cached fonts.
     */
    get fontCacheSize(): number;
    /**
     * Get the number of cached video frames.
     */
    get videoFrameCacheSize(): number;
    /**
     * Get the video frame cache memory usage in bytes.
     */
    get videoFrameCacheUsedBytes(): number;
    private readFileChecked;
    private decodePng;
    private decodeJpeg;
}
//# sourceMappingURL=AssetManager.d.ts.map