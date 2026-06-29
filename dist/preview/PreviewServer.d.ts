import { Composition } from '../Composition.js';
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
export declare class PreviewServer {
    private composition;
    private port;
    private watchFile?;
    private server;
    private wss;
    constructor(composition: Composition, options?: PreviewServerOptions);
    /**
     * Start the preview server.
     */
    start(): Promise<void>;
    /**
     * Stop the preview server.
     */
    stop(): Promise<void>;
    private handleRequest;
    private broadcast;
}
//# sourceMappingURL=PreviewServer.d.ts.map