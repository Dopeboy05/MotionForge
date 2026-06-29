/**
 * Asset manager for loading and caching external resources.
 *
 * Handles images (PNG, JPEG, WebP, GIF, SVG), video frames, fonts, and audio
 * metadata. All loads are cached after first call. Video frames use an LRU
 * eviction policy with configurable memory limits.
 *
 * @module AssetManager
 */
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname } from 'node:path';
import { PNG } from 'pngjs';
import * as jpegJs from 'jpeg-js';
import opentype from 'opentype.js';
import { FrameBuffer } from './FrameBuffer.js';
import { AssetError } from './types.js';
/**
 * Simple LRU cache with byte-level capacity tracking.
 */
class LRUCache {
    capacity;
    currentSize = 0;
    map = new Map();
    order = []; // oldest first
    constructor(capacityBytes) {
        this.capacity = capacityBytes;
    }
    get(key) {
        const entry = this.map.get(key);
        if (!entry)
            return undefined;
        // Move to end (most recently used)
        this.order = this.order.filter((k) => k !== key);
        this.order.push(key);
        return entry.value;
    }
    set(key, value, sizeBytes) {
        // If already exists, remove it first
        if (this.map.has(key)) {
            this.delete(key);
        }
        // Evict until there's room
        while (this.currentSize + sizeBytes > this.capacity && this.order.length > 0) {
            this.evict();
        }
        const entry = { key, value, sizeBytes };
        this.map.set(key, entry);
        this.order.push(key);
        this.currentSize += sizeBytes;
    }
    has(key) {
        return this.map.has(key);
    }
    delete(key) {
        const entry = this.map.get(key);
        if (entry) {
            this.currentSize -= entry.sizeBytes;
            this.map.delete(key);
            this.order = this.order.filter((k) => k !== key);
        }
    }
    get size() {
        return this.map.size;
    }
    get usedBytes() {
        return this.currentSize;
    }
    get capacityBytes() {
        return this.capacity;
    }
    clear() {
        this.map.clear();
        this.order = [];
        this.currentSize = 0;
    }
    evict() {
        const oldest = this.order.shift();
        if (oldest) {
            const entry = this.map.get(oldest);
            if (entry) {
                this.currentSize -= entry.sizeBytes;
                this.map.delete(oldest);
            }
        }
    }
}
// ---------------------------------------------------------------------------
// AssetManager
// ---------------------------------------------------------------------------
/**
 * Manages loading and caching of all external resources.
 *
 * @example
 * const assets = new AssetManager();
 * await assets.preload(['./assets/logo.png', './assets/music.mp3']);
 * const img = await assets.getImage('./assets/logo.png');
 * const font = await assets.getFont('./fonts/Inter.ttf');
 */
export class AssetManager {
    imageCache = new Map();
    fontCache = new Map();
    audioMetaCache = new Map();
    rawFileCache = new Map();
    videoFrameCache;
    /**
     * Create a new AssetManager.
     * @param options - Configuration options.
     */
    constructor(options = {}) {
        const maxCacheMB = options.maxCacheMB ?? 512;
        this.videoFrameCache = new LRUCache(maxCacheMB * 1024 * 1024);
    }
    // ── Preload ─────────────────────────────────────────────────────────
    /**
     * Preload multiple assets in parallel. Caches all results.
     *
     * @param paths - Array of file paths to preload.
     *
     * @example
     * await assets.preload(['./logo.png', './font.ttf', './music.mp3']);
     */
    async preload(paths) {
        await Promise.all(paths.map(async (p) => {
            const ext = extname(p).toLowerCase();
            if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext)) {
                await this.getImage(p);
            }
            else if (['.ttf', '.otf'].includes(ext)) {
                await this.getFont(p);
            }
            else if (['.mp3', '.wav', '.ogg', '.aac', '.m4a', '.flac'].includes(ext)) {
                await this.getAudioMeta(p);
            }
            else {
                // Generic file cache
                await this.getRawFile(p);
            }
        }));
    }
    // ── Images ──────────────────────────────────────────────────────────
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
    async getImage(path) {
        const cached = this.imageCache.get(path);
        if (cached)
            return cached;
        const data = await this.readFileChecked(path);
        const ext = extname(path).toLowerCase();
        let fb;
        switch (ext) {
            case '.png':
                fb = this.decodePng(data);
                break;
            case '.jpg':
            case '.jpeg':
                fb = this.decodeJpeg(data);
                break;
            default:
                throw new AssetError(`Unsupported image format: ${ext}. Supported: .png, .jpg, .jpeg`);
        }
        this.imageCache.set(path, fb);
        return fb;
    }
    // ── Video frames ────────────────────────────────────────────────────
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
    async getVideoFrame(path, timeSeconds) {
        const cacheKey = `${path}@${timeSeconds.toFixed(3)}`;
        const cached = this.videoFrameCache.get(cacheKey);
        if (cached)
            return cached;
        // Verify file exists
        if (!existsSync(path)) {
            throw new AssetError(`Video file not found: ${path}`);
        }
        // Video frame extraction will be implemented with fluent-ffmpeg in Phase 5 (Renderer)
        throw new AssetError('Video frame extraction requires ffmpeg. This feature will be available after Renderer module is built.');
    }
    // ── Fonts ───────────────────────────────────────────────────────────
    /**
     * Load a TrueType or OpenType font. Cached after first load.
     *
     * @param path - Path to the .ttf or .otf file.
     * @returns Parsed opentype.js Font object.
     *
     * @example
     * const font = await assets.getFont('./fonts/Inter.ttf');
     */
    async getFont(path) {
        const cached = this.fontCache.get(path);
        if (cached)
            return cached;
        const data = await this.readFileChecked(path);
        try {
            const font = opentype.parse(data.buffer);
            this.fontCache.set(path, font);
            return font;
        }
        catch (e) {
            throw new AssetError(`Failed to parse font: ${path} — ${e.message}`);
        }
    }
    // ── Audio ───────────────────────────────────────────────────────────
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
    async getAudioMeta(path) {
        const cached = this.audioMetaCache.get(path);
        if (cached)
            return cached;
        const data = await this.readFileChecked(path);
        const meta = {
            path,
            sizeBytes: data.length,
        };
        this.audioMetaCache.set(path, meta);
        return meta;
    }
    // ── Raw file ────────────────────────────────────────────────────────
    /**
     * Load any file as a raw Buffer. Cached after first load.
     *
     * @param path - Path to the file.
     * @returns Buffer of file contents.
     */
    async getRawFile(path) {
        const cached = this.rawFileCache.get(path);
        if (cached)
            return cached;
        const data = await this.readFileChecked(path);
        this.rawFileCache.set(path, data);
        return data;
    }
    // ── Cache management ────────────────────────────────────────────────
    /**
     * Clear all caches. Useful when switching compositions.
     */
    clearAll() {
        this.imageCache.clear();
        this.fontCache.clear();
        this.audioMetaCache.clear();
        this.rawFileCache.clear();
        this.videoFrameCache.clear();
    }
    /**
     * Get the number of cached images.
     */
    get imageCacheSize() {
        return this.imageCache.size;
    }
    /**
     * Get the number of cached fonts.
     */
    get fontCacheSize() {
        return this.fontCache.size;
    }
    /**
     * Get the number of cached video frames.
     */
    get videoFrameCacheSize() {
        return this.videoFrameCache.size;
    }
    /**
     * Get the video frame cache memory usage in bytes.
     */
    get videoFrameCacheUsedBytes() {
        return this.videoFrameCache.usedBytes;
    }
    // ── Internal helpers ────────────────────────────────────────────────
    async readFileChecked(path) {
        try {
            return await readFile(path);
        }
        catch (e) {
            throw new AssetError(`Failed to load file: ${path} — ${e.message}`);
        }
    }
    decodePng(data) {
        try {
            const png = PNG.sync.read(data);
            const fb = new FrameBuffer(png.width, png.height);
            png.data.copy(Buffer.from(fb.data.buffer, fb.data.byteOffset, fb.data.byteLength));
            return fb;
        }
        catch (e) {
            throw new AssetError(`Failed to decode PNG: ${e.message}`);
        }
    }
    decodeJpeg(data) {
        try {
            const jpg = jpegJs.decode(data, { useTArray: true });
            const fb = new FrameBuffer(jpg.width, jpg.height);
            fb.data.set(new Uint8ClampedArray(jpg.data.buffer, jpg.data.byteOffset, jpg.data.byteLength));
            return fb;
        }
        catch (e) {
            throw new AssetError(`Failed to decode JPEG: ${e.message}`);
        }
    }
}
//# sourceMappingURL=AssetManager.js.map