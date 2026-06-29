/**
 * MotionForge — Production-grade programmatic video generation for Node.js.
 *
 * @example
 * import { Composition, Renderer } from 'motionforge';
 * const comp = new Composition({ duration: 10, fps: 30 });
 * comp.addLayer({ id: 'bg', render: (fb) => fb.clear({ r: 0, g: 0, b: 0, a: 255 }) });
 * await new Renderer().render(comp, { output: './video.mp4' });
 *
 * @module motionforge
 */

// Core modules
export { FrameBuffer } from './FrameBuffer.js';
export { Composition } from './Composition.js';
export { Renderer } from './Renderer.js';
export { AssetManager } from './AssetManager.js';
export { WorkerPool } from './WorkerPool.js';

// Animation
export { interpolate, spring, clearSpringCache, useCurrentFrame, fps, durationInFrames } from './animation.js';

// AI
export { AIComposer } from './ai/index.js';

// Types
export type { Color, BlendMode, FilterType, FilterOptions, TextOptions, ResizeAlgorithm } from './types.js';
export { MotionForgeError, BoundsError, AssetError, RenderError } from './types.js';
export type { CompositionOptions, FrameContext, Layer, AudioTrackOptions } from './Composition.js';
export type { RenderOptions, RenderProgress } from './Renderer.js';
export type { EasingName, EasingOptions, SpringOptions } from './animation.js';
export type { AssetManagerOptions, AudioMeta } from './AssetManager.js';
export type { AIComposerOptions, LayerSuggestion } from './ai/index.js';
