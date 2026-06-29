/**
 * AI integration layer for MotionForge.
 *
 * Provides an AIComposer class that uses Claude (or other LLMs) to generate
 * Layer render functions from natural language descriptions, analyze layers,
 * and fix erroring layers automatically.
 *
 * @module ai
 */
import type { Layer } from '../Composition.js';
/**
 * Options for creating an AIComposer instance.
 */
export interface AIComposerOptions {
    /** Anthropic API key. If not provided, reads from ANTHROPIC_API_KEY env var. */
    apiKey?: string;
    /** Model to use. Default 'claude-sonnet-4-20250514'. */
    model?: string;
    /** Maximum tokens for generated responses. Default 4096. */
    maxTokens?: number;
}
/**
 * Suggestions from AI analysis of a layer.
 */
export interface LayerSuggestion {
    /** Type of suggestion. */
    type: 'performance' | 'visual' | 'animation' | 'error';
    /** Description of the suggestion. */
    description: string;
    /** Optional code snippet showing the improvement. */
    code?: string;
}
/**
 * AI-powered layer and composition generator.
 *
 * @example
 * const ai = new AIComposer({ apiKey: process.env.ANTHROPIC_API_KEY });
 * const layer = await ai.generateLayer("A red circle that grows from the center");
 * comp.addLayer(layer);
 */
export declare class AIComposer {
    private apiKey;
    private model;
    private maxTokens;
    constructor(options?: AIComposerOptions);
    /**
     * Generate a Layer from a natural language description.
     *
     * @param prompt - Plain-English description of the desired visual.
     * @param layerId - Optional layer ID. Auto-generated if not provided.
     * @returns A Layer object ready to be added to a Composition.
     *
     * @example
     * const layer = await ai.generateLayer(
     *   "A title card that fades in 'Hello World' over 1 second, white, centered"
     * );
     */
    generateLayer(prompt: string, layerId?: string): Promise<Layer>;
    /**
     * Generate a complete Composition from a description.
     *
     * @param prompt - Description of the entire video.
     * @returns Array of Layer objects to add to a Composition.
     */
    generateLayers(prompt: string): Promise<Layer[]>;
    /**
     * Analyze a layer and suggest improvements.
     *
     * @param layer - The layer to analyze.
     * @returns Array of suggestions.
     */
    analyzeLayer(layer: Layer): Promise<LayerSuggestion[]>;
    /**
     * Fix a layer that throws an error during rendering.
     *
     * @param layer - The broken layer.
     * @param error - The error that was thrown.
     * @returns A fixed Layer.
     */
    fixLayer(layer: Layer, error: Error): Promise<Layer>;
    private callClaude;
    private extractCodeBlock;
    private extractAllCodeBlocks;
    private createRenderFunction;
}
//# sourceMappingURL=index.d.ts.map