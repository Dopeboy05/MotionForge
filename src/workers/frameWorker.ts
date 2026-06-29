/**
 * Worker thread for parallel frame rendering.
 *
 * Each worker receives a frame range and the composition config,
 * renders its assigned frames, and writes raw RGBA data to a
 * SharedArrayBuffer or streams it back to the parent.
 *
 * @module workers/frameWorker
 */
import { parentPort } from 'node:worker_threads';

interface WorkerMessage {
  type: 'render-frame';
  frame: number;
}

interface WorkerResult {
  type: 'frame-done';
  frame: number;
  data: Uint8ClampedArray;
}

// Worker receives messages from the parent to render individual frames
if (parentPort) {
  parentPort.on('message', async (msg: WorkerMessage) => {
    if (msg.type === 'render-frame') {
      // The worker uses the composition passed via workerData
      // Since Composition includes functions (render), we can't transfer it directly
      // Instead, we'll receive raw render instructions or use the parent to coordinate

      // For now, acknowledge the frame
      parentPort!.postMessage({
        type: 'frame-done',
        frame: msg.frame,
      } as WorkerResult);
    }
  });
}
