#!/usr/bin/env node
/**
 * MotionForge CLI — render, preview, still, and probe commands.
 *
 * @example
 * motionforge render composition.ts --output video.mp4
 * motionforge preview composition.ts
 * motionforge still composition.ts --frame 60 --output frame.png
 * motionforge probe composition.ts
 *
 * @module cli
 */
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
/**
 * Parse CLI arguments into structured form.
 */
function parseArgs(argv) {
    const args = argv.slice(2);
    const command = args[0] || 'help';
    const file = args[1] || '';
    const options = {};
    for (let i = 2; i < args.length; i++) {
        if (args[i].startsWith('--')) {
            const key = args[i].replace(/^--/, '');
            const val = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : 'true';
            options[key] = val;
        }
    }
    return { command, file, options };
}
/**
 * Print usage help.
 */
function printHelp() {
    console.log(`
MotionForge — Programmatic video generation for Node.js

Usage:
  motionforge render   <file> [options]   Render a composition to video
  motionforge preview  <file>             Start live preview server
  motionforge still    <file> [options]    Render a single frame to PNG
  motionforge probe    <file>             Print composition metadata
  motionforge help                        Show this help

Render options:
  --output <path>       Output file path (default: ./output.mp4)
  --codec <codec>       libx264 | libx265 | libvpx-vp9 | prores | gif
  --quality <crf>       CRF value 0-51 (default: 23)
  --concurrency <n>     Parallel workers (default: CPU cores - 1)
  --start-frame <n>     First frame to render
  --end-frame <n>       Last frame to render
  --format <fmt>        mp4 | webm | gif | png-sequence
  --scale <factor>      Scale factor (e.g. 0.5 for half resolution)

Still options:
  --frame <n>           Frame number to render (default: 0)
  --output <path>       Output PNG path (default: ./frame.png)
  --scale <factor>      Scale factor

Preview options:
  --port <n>            Server port (default: 3000)
`);
}
/**
 * Dynamically import a composition file.
 */
async function loadComposition(filePath) {
    const absPath = resolve(filePath);
    if (!existsSync(absPath)) {
        console.error(`Error: File not found: ${absPath}`);
        process.exit(1);
    }
    try {
        // For TypeScript files, they need to be compiled first
        // For now, support .js and .mjs
        const mod = await import(absPath);
        const comp = mod.default || mod.composition || mod.comp;
        if (!comp) {
            console.error('Error: Composition file must export a Composition as default, or named "composition" / "comp"');
            process.exit(1);
        }
        return comp;
    }
    catch (e) {
        console.error(`Error loading composition: ${e.message}`);
        process.exit(1);
    }
}
/**
 * Main CLI entry point.
 */
async function main() {
    const { command, file, options } = parseArgs(process.argv);
    switch (command) {
        case 'help':
        case '--help':
        case '-h':
            printHelp();
            break;
        case 'render': {
            if (!file) {
                console.error('Error: No composition file specified');
                process.exit(1);
            }
            const { Renderer } = await import('../Renderer.js');
            const comp = await loadComposition(file);
            const renderer = new Renderer();
            const output = options.output || './output.mp4';
            console.log(`Rendering ${comp.name || 'composition'} to ${output}...`);
            console.log(`  ${comp.width}x${comp.height} @ ${comp.fps}fps, ${comp.getDuration()}s`);
            await renderer.render(comp, {
                output,
                codec: options.codec || 'libx264',
                quality: options.quality ? parseInt(options.quality) : 23,
                startFrame: options['start-frame'] ? parseInt(options['start-frame']) : undefined,
                endFrame: options['end-frame'] ? parseInt(options['end-frame']) : undefined,
                scale: options.scale ? parseFloat(options.scale) : 1,
                format: options.format,
                onProgress: (p) => {
                    process.stdout.write(`\r  [${p.stage}] ${p.percent}% | ${p.framesRendered}/${p.totalFrames} frames | ${p.fps} fps | ETA: ${p.eta}s`);
                },
            });
            console.log('\n  Done!');
            break;
        }
        case 'still': {
            if (!file) {
                console.error('Error: No composition file specified');
                process.exit(1);
            }
            const { Renderer } = await import('../Renderer.js');
            const comp = await loadComposition(file);
            const renderer = new Renderer();
            const frameNum = options.frame ? parseInt(options.frame) : 0;
            const output = options.output || './frame.png';
            const scale = options.scale ? parseFloat(options.scale) : 1;
            console.log(`Rendering frame ${frameNum} to ${output}...`);
            await renderer.renderStill(comp, frameNum, output, scale);
            console.log('  Done!');
            break;
        }
        case 'probe': {
            if (!file) {
                console.error('Error: No composition file specified');
                process.exit(1);
            }
            const comp = await loadComposition(file);
            console.log(`Composition: ${comp.name || 'Untitled'}`);
            console.log(`  Resolution:  ${comp.width}x${comp.height}`);
            console.log(`  FPS:         ${comp.fps}`);
            console.log(`  Duration:    ${comp.getDuration()}s`);
            console.log(`  Total frames: ${comp.getTotalFrames()}`);
            console.log(`  Layers:      ${comp.getLayerCount()}`);
            break;
        }
        case 'preview': {
            if (!file) {
                console.error('Error: No composition file specified');
                process.exit(1);
            }
            const port = options.port ? parseInt(options.port) : 3000;
            console.log(`Starting preview server on http://localhost:${port}...`);
            console.log('(Preview server implementation will be loaded dynamically)');
            try {
                const { PreviewServer } = await import('../preview/PreviewServer.js');
                const comp = await loadComposition(file);
                const server = new PreviewServer(comp, { port, watchFile: resolve(file) });
                await server.start();
            }
            catch (e) {
                console.error(`Preview server error: ${e.message}`);
                process.exit(1);
            }
            break;
        }
        default:
            console.error(`Unknown command: ${command}`);
            printHelp();
            process.exit(1);
    }
}
main().catch((e) => {
    console.error(`Fatal error: ${e.message}`);
    process.exit(1);
});
//# sourceMappingURL=index.js.map