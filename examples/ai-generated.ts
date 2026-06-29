/**
 * AI-generated composition example.
 */
import { Composition } from '../src/Composition.js';
import { Renderer } from '../src/Renderer.js';
import { AIComposer } from '../src/ai/index.js';

async function main() {
  const ai = new AIComposer({
    apiKey: process.env.ANTHROPIC_API_KEY,
  });

  const comp = new Composition({
    width: 1280,
    height: 720,
    fps: 30,
    duration: 5,
    backgroundColor: '#1a1a2e',
    name: 'AI Generated',
  });

  // Generate layers from natural language
  const bgLayer = await ai.generateLayer(
    'A dark blue gradient background that slowly shifts from navy to deep purple over time'
  );
  comp.addLayer(bgLayer);

  const circleLayer = await ai.generateLayer(
    'Three circles that orbit the center of the screen, each a different color (red, green, blue), ' +
    'evenly spaced 120 degrees apart, with radius 30px, orbiting at radius 150px, ' +
    'completing one full rotation over the duration'
  );
  comp.addLayer(circleLayer);

  const titleLayer = await ai.generateLayer(
    'White text "AI Generated" centered on screen, fading in from 0 to 1 second with an easeOut curve'
  );
  comp.addLayer(titleLayer);

  // Render
  const renderer = new Renderer();
  await renderer.render(comp, {
    output: './output/ai-generated.mp4',
    onProgress: (p) => process.stdout.write(`\r${p.percent}%`),
  });
  console.log('\nDone!');
}

main().catch(console.error);
