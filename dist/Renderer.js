/**
 * Renderer — orchestrates the full render pipeline.
 *
 * Renders all frames of a Composition and encodes them to video via ffmpeg.
 * Streams raw frame data directly to ffmpeg stdin to avoid disk I/O.
 *
 * @module Renderer
 */
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { WorkerPool } from './WorkerPool.js';
import { RenderError } from './types.js';
// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------
/**
 * Orchestrates frame rendering and video encoding.
 *
 * @example
 * const renderer = new Renderer();
 * await renderer.render(comp, { output: './video.mp4' });
 */
export class Renderer {
    /**
     * Render a composition to a video file.
     *
     * Frames are rendered sequentially (or in batches) and piped directly
     * to ffmpeg's stdin as raw RGBA data, avoiding disk I/O for frame images.
     *
     * @param composition - The Composition to render.
     * @param options - Render configuration.
     */
    async render(composition, options) {
        const { output, startFrame = 0, codec = 'libx264', quality = 23, pixelFormat, onProgress, preview = false, scale = 1, format, } = options;
        const totalFrames = composition.getTotalFrames();
        const endFrame = options.endFrame ?? totalFrames - 1;
        if (startFrame < 0 || startFrame >= totalFrames) {
            throw new RenderError(`startFrame ${startFrame} out of range [0, ${totalFrames - 1}]`);
        }
        if (endFrame < startFrame || endFrame >= totalFrames) {
            throw new RenderError(`endFrame ${endFrame} out of range [${startFrame}, ${totalFrames - 1}]`);
        }
        const framesToRender = endFrame - startFrame + 1;
        const width = Math.round(composition.width * scale);
        const height = Math.round(composition.height * scale);
        // Determine output format
        const outputFormat = format || this.inferFormat(output);
        // Handle image sequence output
        if (outputFormat === 'png-sequence') {
            await this.renderImageSequence(composition, options, startFrame, endFrame, scale);
            return;
        }
        // Build ffmpeg args
        const ffmpegArgs = this.buildFfmpegArgs(width, height, composition.fps, codec, quality, pixelFormat, outputFormat, output, preview, composition);
        // Ensure output directory exists
        mkdirSync(dirname(output), { recursive: true });
        // Spawn ffmpeg
        const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'pipe', 'pipe'] });
        let ffmpegError = '';
        ffmpeg.stderr?.on('data', (data) => {
            ffmpegError += data.toString();
        });
        const startTime = Date.now();
        let framesRendered = 0;
        try {
            for (let f = startFrame; f <= endFrame; f++) {
                let fb = await composition.renderFrame(f);
                // Scale if needed
                if (scale !== 1) {
                    fb = fb.resize(width, height, preview ? 'nearest' : 'bilinear');
                }
                // Write raw RGBA data to ffmpeg stdin
                const rawData = Buffer.from(fb.data.buffer, fb.data.byteOffset, fb.data.byteLength);
                const canWrite = ffmpeg.stdin.write(rawData);
                if (!canWrite) {
                    await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve));
                }
                framesRendered++;
                if (onProgress) {
                    const elapsed = (Date.now() - startTime) / 1000;
                    const currentFps = framesRendered / elapsed;
                    const remaining = (framesToRender - framesRendered) / currentFps;
                    onProgress({
                        framesRendered,
                        totalFrames: framesToRender,
                        percent: Math.round((framesRendered / framesToRender) * 100),
                        fps: Math.round(currentFps * 10) / 10,
                        eta: Math.round(remaining),
                        stage: 'frames',
                    });
                }
            }
            // Close stdin to signal ffmpeg we're done
            ffmpeg.stdin.end();
            if (onProgress) {
                onProgress({
                    framesRendered,
                    totalFrames: framesToRender,
                    percent: 100,
                    fps: 0,
                    eta: 0,
                    stage: 'encoding',
                });
            }
            // Wait for ffmpeg to finish
            await new Promise((resolve, reject) => {
                ffmpeg.on('close', (code) => {
                    if (code === 0)
                        resolve();
                    else
                        reject(new RenderError(`ffmpeg exited with code ${code}: ${ffmpegError.slice(-500)}`));
                });
                ffmpeg.on('error', (err) => {
                    reject(new RenderError(`ffmpeg error: ${err.message}`));
                });
            });
            if (onProgress) {
                onProgress({
                    framesRendered,
                    totalFrames: framesToRender,
                    percent: 100,
                    fps: 0,
                    eta: 0,
                    stage: 'cleanup',
                });
            }
        }
        catch (e) {
            ffmpeg.kill();
            if (e instanceof RenderError)
                throw e;
            throw new RenderError(`Render failed: ${e.message}`);
        }
    }
    /**
     * Render a single frame to a PNG file.
     *
     * @param composition - The Composition.
     * @param frameNumber - Frame to render.
     * @param outputPath - Output PNG file path.
     * @param scale - Optional scale factor.
     */
    async renderStill(composition, frameNumber, outputPath, scale = 1) {
        let fb = await composition.renderFrame(frameNumber);
        if (scale !== 1) {
            fb = fb.resize(Math.round(composition.width * scale), Math.round(composition.height * scale), 'bilinear');
        }
        mkdirSync(dirname(outputPath), { recursive: true });
        writeFileSync(outputPath, fb.toPngBuffer());
    }
    /**
     * Render a composition using parallel frame batching for multi-core speedup.
     *
     * Uses WorkerPool to render frames in batches of `concurrency` size,
     * then streams them to ffmpeg in order.
     *
     * @param composition - The Composition to render.
     * @param options - Render configuration (concurrency controls batch size).
     */
    async renderParallel(composition, options) {
        const { output, startFrame = 0, codec = 'libx264', quality = 23, pixelFormat, onProgress, preview = false, scale = 1, format, concurrency, } = options;
        const totalFrames = composition.getTotalFrames();
        const endFrame = options.endFrame ?? totalFrames - 1;
        if (startFrame < 0 || startFrame >= totalFrames) {
            throw new RenderError(`startFrame ${startFrame} out of range [0, ${totalFrames - 1}]`);
        }
        if (endFrame < startFrame || endFrame >= totalFrames) {
            throw new RenderError(`endFrame ${endFrame} out of range [${startFrame}, ${totalFrames - 1}]`);
        }
        const framesToRender = endFrame - startFrame + 1;
        const width = Math.round(composition.width * scale);
        const height = Math.round(composition.height * scale);
        const outputFormat = format || this.inferFormat(output);
        if (outputFormat === 'png-sequence') {
            await this.renderImageSequence(composition, options, startFrame, endFrame, scale);
            return;
        }
        const ffmpegArgs = this.buildFfmpegArgs(width, height, composition.fps, codec, quality, pixelFormat, outputFormat, output, preview, composition);
        mkdirSync(dirname(output), { recursive: true });
        const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'pipe', 'pipe'] });
        let ffmpegError = '';
        ffmpeg.stderr?.on('data', (data) => { ffmpegError += data.toString(); });
        const pool = new WorkerPool({ concurrency });
        const startTime = Date.now();
        let framesRendered = 0;
        try {
            for await (const frame of pool.renderStream(composition, startFrame, endFrame)) {
                let rawData = frame.data;
                // Scale if needed
                if (scale !== 1) {
                    const { FrameBuffer } = await import('./FrameBuffer.js');
                    const fb = new FrameBuffer(composition.width, composition.height);
                    fb.data.set(new Uint8ClampedArray(rawData.buffer, rawData.byteOffset, rawData.byteLength));
                    const scaled = fb.resize(width, height, preview ? 'nearest' : 'bilinear');
                    rawData = Buffer.from(scaled.data.buffer, scaled.data.byteOffset, scaled.data.byteLength);
                }
                const canWrite = ffmpeg.stdin.write(rawData);
                if (!canWrite) {
                    await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve));
                }
                framesRendered++;
                if (onProgress) {
                    const elapsed = (Date.now() - startTime) / 1000;
                    const currentFps = framesRendered / elapsed;
                    onProgress({
                        framesRendered,
                        totalFrames: framesToRender,
                        percent: Math.round((framesRendered / framesToRender) * 100),
                        fps: Math.round(currentFps * 10) / 10,
                        eta: Math.round((framesToRender - framesRendered) / currentFps),
                        stage: 'frames',
                    });
                }
            }
            ffmpeg.stdin.end();
            await new Promise((resolve, reject) => {
                ffmpeg.on('close', (code) => {
                    if (code === 0)
                        resolve();
                    else
                        reject(new RenderError(`ffmpeg exited with code ${code}: ${ffmpegError.slice(-500)}`));
                });
                ffmpeg.on('error', (err) => reject(new RenderError(`ffmpeg error: ${err.message}`)));
            });
            if (onProgress) {
                onProgress({ framesRendered, totalFrames: framesToRender, percent: 100, fps: 0, eta: 0, stage: 'cleanup' });
            }
        }
        catch (e) {
            ffmpeg.kill();
            if (e instanceof RenderError)
                throw e;
            throw new RenderError(`Render failed: ${e.message}`);
        }
    }
    // ── Private helpers ───────────────────────────────────────────────────
    inferFormat(output) {
        if (output.endsWith('.webm'))
            return 'webm';
        if (output.endsWith('.gif'))
            return 'gif';
        if (output.endsWith('.mov'))
            return 'mov';
        return 'mp4';
    }
    buildFfmpegArgs(width, height, fps, codec, quality, pixelFormat, outputFormat, output, preview, composition) {
        const args = [
            '-y', // overwrite output
            '-f', 'rawvideo', // input format
            '-pix_fmt', 'rgba', // input pixel format
            '-s', `${width}x${height}`, // input size
            '-r', `${fps}`, // input frame rate
            '-i', 'pipe:0', // read from stdin
        ];
        // Add audio inputs
        const audioTracks = composition.getAudioTracks();
        for (const track of audioTracks) {
            args.push('-i', track.src);
        }
        // Codec settings
        if (outputFormat === 'gif') {
            args.push('-vf', `fps=${fps},split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`);
        }
        else {
            args.push('-c:v', codec);
            if (codec === 'libx264' || codec === 'libx265') {
                args.push('-crf', `${quality}`);
                if (preview)
                    args.push('-preset', 'ultrafast');
                else
                    args.push('-preset', 'medium');
            }
            else if (codec === 'libvpx-vp9') {
                args.push('-crf', `${quality}`, '-b:v', '0');
            }
            else if (codec === 'prores') {
                args.push('-profile:v', '3'); // ProRes HQ
            }
            const pf = pixelFormat ?? (codec === 'prores' ? 'yuva444p10le' : 'yuv420p');
            args.push('-pix_fmt', pf);
        }
        // Audio mixing
        if (audioTracks.length > 0) {
            // Build audio filter chain
            const audioFilters = [];
            for (let i = 0; i < audioTracks.length; i++) {
                const track = audioTracks[i];
                const filters = [];
                const inputIdx = i + 1; // +1 because input 0 is video
                if (track.startTime && track.startTime > 0) {
                    filters.push(`adelay=${Math.round(track.startTime * 1000)}|${Math.round(track.startTime * 1000)}`);
                }
                if (track.volume !== undefined && track.volume !== 1) {
                    filters.push(`volume=${track.volume}`);
                }
                if (track.fadeIn && track.fadeIn > 0) {
                    filters.push(`afade=t=in:d=${track.fadeIn}`);
                }
                if (track.fadeOut && track.fadeOut > 0) {
                    filters.push(`afade=t=out:st=${composition.getDuration() - track.fadeOut}:d=${track.fadeOut}`);
                }
                if (filters.length > 0) {
                    audioFilters.push(`[${inputIdx}:a]${filters.join(',')}[a${i}]`);
                }
            }
            if (audioFilters.length > 0) {
                const mixInputs = audioTracks.map((_, i) => `[a${i}]`).join('');
                audioFilters.push(`${mixInputs}amix=inputs=${audioTracks.length}[aout]`);
                args.push('-filter_complex', audioFilters.join(';'));
                args.push('-map', '0:v', '-map', '[aout]');
            }
            else {
                args.push('-c:a', 'aac');
            }
        }
        args.push('-shortest');
        args.push(output);
        return args;
    }
    async renderImageSequence(composition, options, startFrame, endFrame, scale) {
        const outputDir = dirname(options.output);
        mkdirSync(outputDir, { recursive: true });
        const startTime = Date.now();
        const framesToRender = endFrame - startFrame + 1;
        let framesRendered = 0;
        for (let f = startFrame; f <= endFrame; f++) {
            let fb = await composition.renderFrame(f);
            if (scale !== 1) {
                fb = fb.resize(Math.round(composition.width * scale), Math.round(composition.height * scale), 'bilinear');
            }
            const pad = String(f).padStart(6, '0');
            const filePath = options.output.replace('%d', pad).replace('%06d', pad);
            writeFileSync(filePath, fb.toPngBuffer());
            framesRendered++;
            if (options.onProgress) {
                const elapsed = (Date.now() - startTime) / 1000;
                const currentFps = framesRendered / elapsed;
                options.onProgress({
                    framesRendered,
                    totalFrames: framesToRender,
                    percent: Math.round((framesRendered / framesToRender) * 100),
                    fps: Math.round(currentFps * 10) / 10,
                    eta: Math.round((framesToRender - framesRendered) / currentFps),
                    stage: 'frames',
                });
            }
        }
    }
}
//# sourceMappingURL=Renderer.js.map