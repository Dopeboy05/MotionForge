/**
 * Preview server for live-previewing compositions during development.
 *
 * Serves a minimal HTML player with scrubber, renders frames on demand,
 * and uses WebSocket to broadcast reload events when files change.
 *
 * @module PreviewServer
 */
import { createServer, type Server, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { Composition } from '../Composition.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Preview server options.
 */
export interface PreviewServerOptions {
  /** Port to listen on. Default 3000. */
  port?: number;
  /** Path to the composition file to watch for changes. */
  watchFile?: string;
}

/**
 * A local dev server for live preview while coding.
 *
 * @example
 * const server = new PreviewServer(composition, { port: 3000 });
 * await server.start();
 */
export class PreviewServer {
  private composition: Composition;
  private port: number;
  private watchFile?: string;
  private server: Server | null = null;
  private wss: WebSocketServer | null = null;

  constructor(composition: Composition, options: PreviewServerOptions = {}) {
    this.composition = composition;
    this.port = options.port ?? 3000;
    this.watchFile = options.watchFile;
  }

  /**
   * Start the preview server.
   */
  async start(): Promise<void> {
    this.server = createServer(async (req, res) => {
      await this.handleRequest(req, res);
    });

    this.wss = new WebSocketServer({ server: this.server });

    // Watch file for changes
    if (this.watchFile) {
      try {
        const { watch } = await import('node:fs');
        watch(this.watchFile, () => {
          this.broadcast('reload');
        });
      } catch {
        // File watching not critical
      }
    }

    return new Promise((resolve) => {
      this.server!.listen(this.port, () => {
        console.log(`Preview server running at http://localhost:${this.port}`);
        resolve();
      });
    });
  }

  /**
   * Stop the preview server.
   */
  async stop(): Promise<void> {
    if (this.wss) this.wss.close();
    if (this.server) {
      return new Promise((resolve) => {
        this.server!.close(() => resolve());
      });
    }
  }

  private async handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url || '/', `http://localhost:${this.port}`);

    // GET /frame/:number → PNG
    const frameMatch = url.pathname.match(/^\/frame\/(\d+)$/);
    if (frameMatch) {
      try {
        const frameNum = parseInt(frameMatch[1]);
        const fb = await this.composition.renderFrame(frameNum);
        const png = fb.toPngBuffer();
        res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' });
        res.end(png);
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: (e as Error).message }));
      }
      return;
    }

    // GET /info → composition metadata
    if (url.pathname === '/info') {
      const info = {
        width: this.composition.width,
        height: this.composition.height,
        fps: this.composition.fps,
        duration: this.composition.getDuration(),
        totalFrames: this.composition.getTotalFrames(),
        name: this.composition.name,
      };
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(info));
      return;
    }

    // Serve static HTML
    if (url.pathname === '/' || url.pathname === '/index.html') {
      try {
        const html = readFileSync(join(__dirname, 'public', 'index.html'), 'utf-8');
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(html);
      } catch {
        res.writeHead(500);
        res.end('Failed to load preview page');
      }
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  }

  private broadcast(message: string): void {
    if (!this.wss) return;
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    }
  }
}
