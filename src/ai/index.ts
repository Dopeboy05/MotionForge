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
import { MotionForgeError } from '../types.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// System prompt with the full MotionForge API
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are a MotionForge expert. You generate JavaScript/TypeScript layer render functions for a programmatic video generation framework.

A Layer render function has the signature:
  (fb: FrameBuffer, ctx: FrameContext) => void | Promise<void>

Available on fb (FrameBuffer):
  - fb.setPixel(x, y, {r, g, b, a})
  - fb.clear({r, g, b, a})
  - fb.fillRect(x, y, w, h, color)
  - fb.drawRect(x, y, w, h, color)
  - fb.drawLine(x0, y0, x1, y1, color, thickness?)
  - fb.drawCircle(cx, cy, radius, color)
  - fb.fillCircle(cx, cy, radius, color)
  - fb.drawEllipse(cx, cy, rx, ry, color)
  - fb.fillEllipse(cx, cy, rx, ry, color)
  - fb.drawPolygon(vertices, color)
  - fb.fillPolygon(vertices, color)
  - fb.drawRoundedRect(x, y, w, h, radius, color)
  - fb.fillRoundedRect(x, y, w, h, radius, color)
  - fb.drawBezier(p0, p1, p2, p3, color, thickness?)
  - fb.drawText(text, x, y, {font?, size?, color?, align?, letterSpacing?, lineHeight?})

Available on ctx (FrameContext):
  - ctx.time (seconds), ctx.frame, ctx.fps, ctx.duration
  - ctx.width, ctx.height, ctx.progress (0-1)
  - ctx.interpolate(value, inputRange, outputRange, {easing?, extrapolate?})
  - ctx.spring({mass?, stiffness?, damping?, initialVelocity?, from?, to?})

Easing options: 'linear', 'easeIn', 'easeOut', 'easeInOut', 'easeInCubic', 'easeOutCubic',
  'easeInOutCubic', 'easeInElastic', 'easeOutElastic', 'easeInBounce', 'easeOutBounce', 'steps(n)'

Color is {r: 0-255, g: 0-255, b: 0-255, a: 0-255}.

Rules:
1. Output ONLY a single async function body wrapped in \`\`\`javascript code block.
2. The function receives (fb, ctx) as parameters.
3. Do not import anything — all tools are on fb and ctx.
4. Use ctx.interpolate and ctx.spring for animations.
5. Keep code clean and well-commented.`;

// ---------------------------------------------------------------------------
// AIComposer
// ---------------------------------------------------------------------------

/**
 * AI-powered layer and composition generator.
 *
 * @example
 * const ai = new AIComposer({ apiKey: process.env.ANTHROPIC_API_KEY });
 * const layer = await ai.generateLayer("A red circle that grows from the center");
 * comp.addLayer(layer);
 */
export class AIComposer {
  private apiKey: string;
  private model: string;
  private maxTokens: number;

  constructor(options: AIComposerOptions = {}) {
    this.apiKey = options.apiKey || process.env.ANTHROPIC_API_KEY || '';
    this.model = options.model || 'claude-sonnet-4-20250514';
    this.maxTokens = options.maxTokens || 4096;

    if (!this.apiKey) {
      throw new MotionForgeError(
        'AI API key required. Pass apiKey in options or set ANTHROPIC_API_KEY env var.'
      );
    }
  }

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
  async generateLayer(prompt: string, layerId?: string): Promise<Layer> {
    const response = await this.callClaude(
      SYSTEM_PROMPT,
      `Generate a MotionForge layer render function for: ${prompt}`
    );

    const code = this.extractCodeBlock(response);
    const renderFn = this.createRenderFunction(code);

    return {
      id: layerId || `ai-layer-${Date.now()}`,
      name: prompt.slice(0, 50),
      render: renderFn,
    };
  }

  /**
   * Generate a complete Composition from a description.
   *
   * @param prompt - Description of the entire video.
   * @returns Array of Layer objects to add to a Composition.
   */
  async generateLayers(prompt: string): Promise<Layer[]> {
    const response = await this.callClaude(
      SYSTEM_PROMPT + '\n\nGenerate MULTIPLE layers, each in a separate ```javascript block. Label each with a comment like // Layer: name',
      `Generate MotionForge layers for this video: ${prompt}`
    );

    const blocks = this.extractAllCodeBlocks(response);
    return blocks.map((code, i) => {
      const renderFn = this.createRenderFunction(code);
      return {
        id: `ai-layer-${i}`,
        name: `AI Layer ${i}`,
        render: renderFn,
        zIndex: i,
      };
    });
  }

  /**
   * Analyze a layer and suggest improvements.
   *
   * @param layer - The layer to analyze.
   * @returns Array of suggestions.
   */
  async analyzeLayer(layer: Layer): Promise<LayerSuggestion[]> {
    const code = layer.render.toString();
    const response = await this.callClaude(
      'You are a MotionForge code reviewer. Analyze the layer render function and suggest improvements for performance, visual quality, and animation smoothness. Return suggestions as a JSON array.',
      `Analyze this MotionForge layer:\n\`\`\`javascript\n${code}\n\`\`\``
    );

    try {
      const jsonMatch = response.match(/\[[\s\S]*\]/);
      if (jsonMatch) return JSON.parse(jsonMatch[0]) as LayerSuggestion[];
    } catch { /* parse error */ }
    return [{ type: 'visual', description: response }];
  }

  /**
   * Fix a layer that throws an error during rendering.
   *
   * @param layer - The broken layer.
   * @param error - The error that was thrown.
   * @returns A fixed Layer.
   */
  async fixLayer(layer: Layer, error: Error): Promise<Layer> {
    const code = layer.render.toString();
    const response = await this.callClaude(
      SYSTEM_PROMPT,
      `This MotionForge layer throws an error. Fix it.\n\nOriginal code:\n\`\`\`javascript\n${code}\n\`\`\`\n\nError: ${error.message}\n\nProvide the fixed render function.`
    );

    const fixedCode = this.extractCodeBlock(response);
    const renderFn = this.createRenderFunction(fixedCode);

    return {
      ...layer,
      id: layer.id + '-fixed',
      render: renderFn,
    };
  }

  // ── Private ───────────────────────────────────────────────────────────

  private async callClaude(system: string, userMessage: string): Promise<string> {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: this.maxTokens,
        system,
        messages: [{ role: 'user', content: userMessage }],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new MotionForgeError(`AI API error (${response.status}): ${errText.slice(0, 200)}`);
    }

    const data = await response.json() as { content: Array<{ type: string; text: string }> };
    const textBlock = data.content.find((b) => b.type === 'text');
    if (!textBlock) throw new MotionForgeError('AI returned no text content');
    return textBlock.text;
  }

  private extractCodeBlock(text: string): string {
    const match = text.match(/```(?:javascript|typescript|js|ts)?\s*\n([\s\S]*?)```/);
    if (!match) throw new MotionForgeError('AI response did not contain a code block');
    return match[1].trim();
  }

  private extractAllCodeBlocks(text: string): string[] {
    const blocks: string[] = [];
    const regex = /```(?:javascript|typescript|js|ts)?\s*\n([\s\S]*?)```/g;
    let match;
    while ((match = regex.exec(text)) !== null) {
      blocks.push(match[1].trim());
    }
    if (blocks.length === 0) throw new MotionForgeError('AI response contained no code blocks');
    return blocks;
  }

  private createRenderFunction(code: string): (fb: unknown, ctx: unknown) => void | Promise<void> {
    try {
      // Create a function from the code string
      // The code should be a function body that uses fb and ctx
      const fn = new Function('fb', 'ctx', code) as (fb: unknown, ctx: unknown) => void | Promise<void>;
      return fn;
    } catch (e) {
      throw new MotionForgeError(`Failed to create render function from AI code: ${(e as Error).message}`);
    }
  }
}
