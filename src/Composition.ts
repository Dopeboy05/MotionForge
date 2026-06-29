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
import type { BlendMode, Color } from './types.js';
import type { EasingOptions, SpringOptions } from './animation.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let layerIdCounter = 0;

function parseColor(color: string | Color | undefined): Color {
  if (!color) return { r: 0, g: 0, b: 0, a: 255 };
  if (typeof color !== 'string') return color;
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
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly name: string;
  private _duration: number;
  private backgroundColor: Color;
  private layers: Layer[] = [];
  private layerCache = new Map<string, FrameBuffer>();
  private audioTracks: AudioTrackOptions[] = [];

  constructor(options: CompositionOptions) {
    if (options.duration <= 0) throw new MotionForgeError('Duration must be > 0');
    this.width = options.width ?? 1920;
    this.height = options.height ?? 1080;
    this.fps = options.fps ?? 30;
    this._duration = options.duration;
    this.backgroundColor = parseColor(options.backgroundColor);
    this.name = options.name ?? 'Untitled';
  }

  // ── Duration ──────────────────────────────────────────────────────────

  /** Get composition duration in seconds. */
  getDuration(): number {
    return this._duration;
  }

  /** Set composition duration in seconds. */
  setDuration(seconds: number): void {
    if (seconds <= 0) throw new MotionForgeError('Duration must be > 0');
    this._duration = seconds;
  }

  /** Get total number of frames. */
  getTotalFrames(): number {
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
  addLayer(layer: Layer): string {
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
  removeLayer(id: string): void {
    const idx = this.layers.findIndex((l) => l.id === id);
    if (idx === -1) throw new MotionForgeError(`Layer '${id}' not found`);
    this.layers.splice(idx, 1);
    this.layerCache.delete(id);
  }

  /**
   * Reorder a layer to a new index position.
   * @param id - Layer ID.
   * @param newIndex - New position (0-based).
   */
  reorderLayer(id: string, newIndex: number): void {
    const idx = this.layers.findIndex((l) => l.id === id);
    if (idx === -1) throw new MotionForgeError(`Layer '${id}' not found`);
    const [layer] = this.layers.splice(idx, 1);
    this.layers.splice(Math.max(0, Math.min(this.layers.length, newIndex)), 0, layer);
  }

  /**
   * Get all layer IDs in render order.
   */
  getLayerIds(): string[] {
    return this.layers.map((l) => l.id);
  }

  /**
   * Get the number of layers.
   */
  getLayerCount(): number {
    return this.layers.length;
  }

  // ── Audio ─────────────────────────────────────────────────────────────

  /**
   * Add an audio track to the composition.
   * Audio is mixed by ffmpeg at encode time — not loaded into JS memory.
   *
   * @param options - Audio track configuration.
   */
  addAudioTrack(options: AudioTrackOptions): void {
    this.audioTracks.push(options);
  }

  /**
   * Get all registered audio tracks.
   */
  getAudioTracks(): AudioTrackOptions[] {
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
  async renderFrame(frameNumber: number): Promise<FrameBuffer> {
    const totalFrames = this.getTotalFrames();
    if (frameNumber < 0 || frameNumber >= totalFrames) {
      throw new MotionForgeError(
        `Frame ${frameNumber} out of range [0, ${totalFrames - 1}]`
      );
    }

    const time = frameNumber / this.fps;
    const progress = totalFrames > 1 ? frameNumber / (totalFrames - 1) : 0;

    // Update global frame state for standalone helpers
    _setFrameState(frameNumber, this.fps, totalFrames);

    // Build FrameContext
    const ctx: FrameContext = {
      time,
      frame: frameNumber,
      fps: this.fps,
      duration: this._duration,
      width: this.width,
      height: this.height,
      progress,
      interpolate: (value, inputRange, outputRange, options) =>
        interpolate(value, inputRange, outputRange, options),
      spring: (options) =>
        spring({ ...options, frame: frameNumber, fps: this.fps }),
    };

    // Start with background
    const output = new FrameBuffer(this.width, this.height);
    output.clear(this.backgroundColor);

    // Render each active layer
    for (const layer of this.layers) {
      const startTime = layer.startTime ?? 0;
      const endTime = layer.endTime ?? this._duration;

      // Skip layers outside their time range
      if (time < startTime || time > endTime) continue;

      // Render into a temp buffer
      const layerFb = new FrameBuffer(this.width, this.height);

      // Check cache
      if (layer.cache && this.layerCache.has(layer.id)) {
        const cached = this.layerCache.get(layer.id)!;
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
      } else {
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

  private compositeLayer(output: FrameBuffer, layerFb: FrameBuffer, layer: Layer): void {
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

  private sortLayers(): void {
    this.layers.sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
  }

  /**
   * Serialize composition config for worker transfer.
   * @internal
   */
  toConfig(): CompositionOptions & { layerCount: number } {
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
