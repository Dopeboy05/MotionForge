/**
 * Composition — manages the scene graph, timeline, and per-frame rendering.
 *
 * A Composition holds an ordered set of Layers, each with a render function
 * that draws into a FrameBuffer. Layers can have time spans, opacity, blend
 * modes, and optional frame caching.
 *
 * @module Composition
 */
import { FrameBuffer } from './FrameBuffer.js';
import { interpolate, spring, _setFrameState } from './animation.js';
import { MotionForgeError } from './types.js';
// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
let layerIdCounter = 0;
function parseColor(color) {
    if (!color)
        return { r: 0, g: 0, b: 0, a: 255 };
    if (typeof color !== 'string')
        return color;
    const hex = color.replace('#', '');
    if (hex.length === 6) {
        return {
            r: parseInt(hex.slice(0, 2), 16),
            g: parseInt(hex.slice(2, 4), 16),
            b: parseInt(hex.slice(4, 6), 16),
            a: 255,
        };
    }
    if (hex.length === 8) {
        return {
            r: parseInt(hex.slice(0, 2), 16),
            g: parseInt(hex.slice(2, 4), 16),
            b: parseInt(hex.slice(4, 6), 16),
            a: parseInt(hex.slice(6, 8), 16),
        };
    }
    return { r: 0, g: 0, b: 0, a: 255 };
}
// ---------------------------------------------------------------------------
// Composition
// ---------------------------------------------------------------------------
/**
 * Manages the scene graph, timeline, and per-frame state for a video composition.
 *
 * @example
 * const comp = new Composition({ duration: 5, fps: 30 });
 * comp.addLayer({
 *   id: 'bg',
 *   render: (fb, ctx) => fb.clear({ r: 0, g: 0, b: 0, a: 255 }),
 * });
 * const frame = await comp.renderFrame(0);
 */
export class Composition {
    width;
    height;
    fps;
    name;
    _duration;
    backgroundColor;
    layers = [];
    layerCache = new Map();
    audioTracks = [];
    constructor(options) {
        if (options.duration <= 0)
            throw new MotionForgeError('Duration must be > 0');
        this.width = options.width ?? 1920;
        this.height = options.height ?? 1080;
        this.fps = options.fps ?? 30;
        this._duration = options.duration;
        this.backgroundColor = parseColor(options.backgroundColor);
        this.name = options.name ?? 'Untitled';
    }
    // ── Duration ──────────────────────────────────────────────────────────
    /** Get composition duration in seconds. */
    getDuration() {
        return this._duration;
    }
    /** Set composition duration in seconds. */
    setDuration(seconds) {
        if (seconds <= 0)
            throw new MotionForgeError('Duration must be > 0');
        this._duration = seconds;
    }
    /** Get total number of frames. */
    getTotalFrames() {
        return Math.ceil(this._duration * this.fps);
    }
    // ── Layer management ──────────────────────────────────────────────────
    /**
     * Add a layer to the composition.
     * @param layer - Layer definition. If `id` is not set, one is generated.
     * @returns The layer's ID.
     *
     * @example
     * const id = comp.addLayer({
     *   id: 'title',
     *   render: (fb, ctx) => { ... },
     *   startTime: 1,
     *   endTime: 3,
     * });
     */
    addLayer(layer) {
        if (!layer.id) {
            layer.id = `layer-${++layerIdCounter}`;
        }
        if (this.layers.some((l) => l.id === layer.id)) {
            throw new MotionForgeError(`Layer with id '${layer.id}' already exists`);
        }
        this.layers.push(layer);
        this.sortLayers();
        return layer.id;
    }
    /**
     * Remove a layer by ID.
     * @param id - Layer ID to remove.
     */
    removeLayer(id) {
        const idx = this.layers.findIndex((l) => l.id === id);
        if (idx === -1)
            throw new MotionForgeError(`Layer '${id}' not found`);
        this.layers.splice(idx, 1);
        this.layerCache.delete(id);
    }
    /**
     * Reorder a layer to a new index position.
     * @param id - Layer ID.
     * @param newIndex - New position (0-based).
     */
    reorderLayer(id, newIndex) {
        const idx = this.layers.findIndex((l) => l.id === id);
        if (idx === -1)
            throw new MotionForgeError(`Layer '${id}' not found`);
        const [layer] = this.layers.splice(idx, 1);
        this.layers.splice(Math.max(0, Math.min(this.layers.length, newIndex)), 0, layer);
    }
    /**
     * Get all layer IDs in render order.
     */
    getLayerIds() {
        return this.layers.map((l) => l.id);
    }
    /**
     * Get the number of layers.
     */
    getLayerCount() {
        return this.layers.length;
    }
    // ── Audio ─────────────────────────────────────────────────────────────
    /**
     * Add an audio track to the composition.
     * Audio is mixed by ffmpeg at encode time — not loaded into JS memory.
     *
     * @param options - Audio track configuration.
     */
    addAudioTrack(options) {
        this.audioTracks.push(options);
    }
    /**
     * Get all registered audio tracks.
     */
    getAudioTracks() {
        return [...this.audioTracks];
    }
    // ── Frame rendering ───────────────────────────────────────────────────
    /**
     * Render a single frame of the composition.
     *
     * @param frameNumber - Zero-based frame number.
     * @returns FrameBuffer containing the composited frame.
     *
     * @example
     * const fb = await comp.renderFrame(0);
     * const png = fb.toPngBuffer();
     */
    async renderFrame(frameNumber) {
        const totalFrames = this.getTotalFrames();
        if (frameNumber < 0 || frameNumber >= totalFrames) {
            throw new MotionForgeError(`Frame ${frameNumber} out of range [0, ${totalFrames - 1}]`);
        }
        const time = frameNumber / this.fps;
        const progress = totalFrames > 1 ? frameNumber / (totalFrames - 1) : 0;
        // Update global frame state for standalone helpers
        _setFrameState(frameNumber, this.fps, totalFrames);
        // Build FrameContext
        const ctx = {
            time,
            frame: frameNumber,
            fps: this.fps,
            duration: this._duration,
            width: this.width,
            height: this.height,
            progress,
            interpolate: (value, inputRange, outputRange, options) => interpolate(value, inputRange, outputRange, options),
            spring: (options) => spring({ ...options, frame: frameNumber, fps: this.fps }),
        };
        // Start with background
        const output = new FrameBuffer(this.width, this.height);
        output.clear(this.backgroundColor);
        // Render each active layer
        for (const layer of this.layers) {
            const startTime = layer.startTime ?? 0;
            const endTime = layer.endTime ?? this._duration;
            // Skip layers outside their time range
            if (time < startTime || time > endTime)
                continue;
            // Render into a temp buffer
            const layerFb = new FrameBuffer(this.width, this.height);
            // Check cache
            if (layer.cache && this.layerCache.has(layer.id)) {
                const cached = this.layerCache.get(layer.id);
                // Render fresh to compare
                await layer.render(layerFb, ctx);
                const diffPct = layerFb.diff(cached);
                if (diffPct < 0.001) {
                    // Reuse cached
                    this.compositeLayer(output, cached, layer);
                    continue;
                }
                // Update cache
                this.layerCache.set(layer.id, layerFb.clone());
            }
            else {
                await layer.render(layerFb, ctx);
                if (layer.cache) {
                    this.layerCache.set(layer.id, layerFb.clone());
                }
            }
            this.compositeLayer(output, layerFb, layer);
        }
        return output;
    }
    // ── Private helpers ───────────────────────────────────────────────────
    compositeLayer(output, layerFb, layer) {
        const opacity = layer.opacity ?? 1;
        const mode = layer.blendMode ?? 'normal';
        if (opacity < 1) {
            // Apply opacity to the layer buffer
            for (let i = 3; i < layerFb.data.length; i += 4) {
                layerFb.data[i] = Math.round(layerFb.data[i] * opacity);
            }
        }
        output.alphaComposite(layerFb, mode);
    }
    sortLayers() {
        this.layers.sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
    }
    /**
     * Serialize composition config for worker transfer.
     * @internal
     */
    toConfig() {
        return {
            width: this.width,
            height: this.height,
            fps: this.fps,
            duration: this._duration,
            backgroundColor: this.backgroundColor,
            name: this.name,
            layerCount: this.layers.length,
        };
    }
}
//# sourceMappingURL=Composition.js.map