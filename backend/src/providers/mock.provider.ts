import { randomUUID } from 'node:crypto';
import type {
  GenerationProvider,
  GenerationRequest,
  GenerationStatus,
} from './generation-provider.js';

const QUEUED_FOR_MS = 2_000;
const RUNS_FOR_MS = 8_000;
const MAX_TRACKED = 1_000;

interface MockGeneration {
  submittedAt: number;
  videoUrl: string;
}

/**
 * Development stand-in for fal.ai: costs nothing and "generates" the source
 * video back after a short delay, so the whole job flow can be exercised.
 * State is in memory, so requests submitted before a restart come back failed.
 */
export class MockProvider implements GenerationProvider {
  private readonly generations = new Map<string, MockGeneration>();

  constructor(private readonly now: () => number = Date.now) {}

  submit(request: GenerationRequest): Promise<string> {
    const requestId = `mock-${randomUUID()}`;
    if (this.generations.size >= MAX_TRACKED) {
      const oldest = this.generations.keys().next().value;
      if (oldest) this.generations.delete(oldest);
    }
    this.generations.set(requestId, {
      submittedAt: this.now(),
      videoUrl: request.videoUrl,
    });
    return Promise.resolve(requestId);
  }

  getStatus(_model: string, requestId: string): Promise<GenerationStatus> {
    const generation = this.generations.get(requestId);
    if (!generation) {
      return Promise.resolve({
        state: 'failed',
        error: 'Mock generation not found (the server restarted)',
      });
    }

    const elapsed = this.now() - generation.submittedAt;
    if (elapsed < QUEUED_FOR_MS) return Promise.resolve({ state: 'queued' });
    if (elapsed < QUEUED_FOR_MS + RUNS_FOR_MS) {
      return Promise.resolve({ state: 'running' });
    }

    return Promise.resolve({
      state: 'succeeded',
      videoUrl: generation.videoUrl,
    });
  }
}
