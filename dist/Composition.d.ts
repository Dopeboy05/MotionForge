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
import type { BlendMode, Color } from './types.js';
import type { EasingOptions, SpringOptions } from './animation.js';
/**
 * Options for creating a Composition.
 *
 * @example
 * const comp = new Composition({ width: 1920, height: 1080, fps: 30, duration: 10 });
 */
export interface CompositionOptions {
    /** Width in pixels. Default 1920. */
    width?: number;
    /** Height in pixels. Default 1080. */
    height?: number;
    /** Frames per second. Default 30. */
    fps?: number;
    /** Duration in seconds. */
    duration: number;
    /** Background color as hex or {r,g,b,a}. Default '#000000'. */
    backgroundColor?: string | Color;
    /** Optional composition name. */
    name?: string;
}
/**
 * Context passed to every layer's render function each frame.
 */
export interface FrameContext {
    /** Current time in seconds. */
    time: number;
    /** Current frame number. */
    frame: number;
    /** Frames per second. */
    fps: number;
    /** Duration in seconds. */
    duration: number;
    /** Composition width. */
    width: number;
    /** Composition height. */
    height: number;
    /** Progress from 0 to 1. */
    progress: number;
    /** Map a value through eased ranges. */
    interpolate: (value: number, inputRange: number[], outputRange: number[], options?: EasingOptions) => number;
    /** Physics-based spring value. */
    spring: (options: Omit<SpringOptions, 'frame' | 'fps'>) => number;
}
/**
 * A renderable layer in the composition.
 */
export interface Layer {
    /** Unique layer ID. */
    id: string;
    /** Optional display name. */
    name?: string;
    /** Render function called each frame. */
    render: (fb: FrameBuffer, ctx: FrameContext) => void | Promise<void>;
    /** Start time in seconds. Default 0. */
    startTime?: number;
    /** End time in seconds. Default composition duration. */
    endTime?: number;
    /** Opacity 0–1. Default 1. */
    opacity?: number;
    /** Blend mode for compositing. Default 'normal'. */
    blendMode?: BlendMode;
    /** If true, cache this layer's output when unchanged. */
    cache?: boolean;
    /** Z-index for ordering. Higher = on top. */
    zIndex?: number;
}
/**
 * Options for adding an audio track.
 */
export interface AudioTrackOptions {
    /** Path to audio file. */
    src: string;
    /** Start time in seconds within the composition. Default 0. */
    startTime?: number;
    /** Volume multiplier 0–1. Default 1. */
    volume?: number;
    /** Fade in duration in seconds. Default 0. */
    fadeIn?: number;
    /** Fade out duration in seconds. Default 0. */
    fadeOut?: number;
    /** Loop the audio. Default false. */
    loop?: boolean;
}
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
export declare class Composition {
    readonly width: number;
    readonly height: number;
    readonly fps: number;
    readonly name: string;
    private _duration;
    private backgroundColor;
    private layers;
    private layerCache;
    private audioTracks;
    constructor(options: CompositionOptions);
    /** Get composition duration in seconds. */
    getDuration(): number;
    /** Set composition duration in seconds. */
    setDuration(seconds: number): void;
    /** Get total number of frames. */
    getTotalFrames(): number;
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
    addLayer(layer: Layer): string;
    /**
     * Remove a layer by ID.
     * @param id - Layer ID to remove.
     */
    removeLayer(id: string): void;
    /**
     * Reorder a layer to a new index position.
     * @param id - Layer ID.
     * @param newIndex - New position (0-based).
     */
    reorderLayer(id: string, newIndex: number): void;
    /**
     * Get all layer IDs in render order.
     */
    getLayerIds(): string[];
    /**
     * Get the number of layers.
     */
    getLayerCount(): number;
    /**
     * Add an audio track to the composition.
     * Audio is mixed by ffmpeg at encode time — not loaded into JS memory.
     *
     * @param options - Audio track configuration.
     */
    addAudioTrack(options: AudioTrackOptions): void;
    /**
     * Get all registered audio tracks.
     */
    getAudioTracks(): AudioTrackOptions[];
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
    renderFrame(frameNumber: number): Promise<FrameBuffer>;
    private compositeLayer;
    private sortLayers;
    /**
     * Serialize composition config for worker transfer.
     * @internal
     */
    toConfig(): CompositionOptions & {
        layerCount: number;
    };
}
//# sourceMappingURL=Composition.d.ts.map