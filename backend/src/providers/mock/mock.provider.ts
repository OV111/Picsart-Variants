import { DemoLibrary, type DemoResult } from '../../demo/demo-library.js';
import type { StorageService } from '../../storage/storage.service.js';
import type {
  GenerationProvider,
  GenerationRequest,
  GenerationStatus,
} from '../generation-provider.js';

const QUEUED_FOR_MS = 2_000;
// Each generation runs for a different time in this range, so a grid of variations fills in
// one card at a time instead of all at once. Wider than the 5 s poll interval on purpose.
const MIN_RUN_MS = 8_000;
const RUN_SPREAD_MS = 10_000;
const REQUEST_ID_PREFIX = 'mock-';

interface MockGeneration {
  submittedAt: number;
  runsForMs: number;
  videoUrl: string;
}

/**
 * Development and demo stand-in for fal.ai; costs nothing. For a prepared demo clip it
 * returns that clip's prepared results, one per variation in turn; for anything else it
 * "generates" the source video back. Either way after a short, realistic delay.
 *
 * The request id carries the whole generation, so polling survives a backend restart.
 */
export class MockProvider implements GenerationProvider {
  private readonly nextResultIndex = new Map<string, number>();
  private readonly uploads = new Map<string, Promise<string>>();

  constructor(
    private readonly storage: StorageService,
    private readonly demo: DemoLibrary = DemoLibrary.empty(),
    private readonly now: () => number = Date.now,
    private readonly random: () => number = Math.random,
  ) {}

  async submit(request: GenerationRequest): Promise<string> {
    const results = this.demo.resultsFor(request.sourceFilename);
    const videoUrl = results
      ? await this.uploadOnce(
          this.pickNextResult(request.sourceFilename, results),
        )
      : request.videoUrl;

    const generation: MockGeneration = {
      submittedAt: this.now(),
      runsForMs: MIN_RUN_MS + Math.floor(this.random() * RUN_SPREAD_MS),
      videoUrl,
    };
    return (
      REQUEST_ID_PREFIX +
      Buffer.from(JSON.stringify(generation)).toString('base64url')
    );
  }

  getStatus(_model: string, requestId: string): Promise<GenerationStatus> {
    const generation = decodeRequestId(requestId);
    if (!generation) {
      return Promise.resolve({
        state: 'failed',
        error: 'Unreadable mock request id',
      });
    }

    const elapsedMs = this.now() - generation.submittedAt;
    if (elapsedMs < QUEUED_FOR_MS) return Promise.resolve({ state: 'queued' });
    if (elapsedMs < QUEUED_FOR_MS + generation.runsForMs) {
      return Promise.resolve({ state: 'running' });
    }

    return Promise.resolve({
      state: 'succeeded',
      videoUrl: generation.videoUrl,
    });
  }

  // Variations of one job, and "More like this", walk through the prepared results in order.
  private pickNextResult(
    sourceFilename: string,
    results: DemoResult[],
  ): DemoResult {
    const key = sourceFilename.toLowerCase();
    const index = this.nextResultIndex.get(key) ?? 0;
    this.nextResultIndex.set(key, index + 1);
    return results[index % results.length];
  }

  // One upload per clip per process; a failed upload is forgotten so the retry tries again.
  private uploadOnce(result: DemoResult): Promise<string> {
    let url = this.uploads.get(result.key);
    if (!url) {
      url = this.storage
        .putVideoFile(result.filePath, result.key)
        .then((stored) => stored.url);
      url.catch(() => this.uploads.delete(result.key));
      this.uploads.set(result.key, url);
    }
    return url;
  }
}

function decodeRequestId(requestId: string): MockGeneration | null {
  if (!requestId.startsWith(REQUEST_ID_PREFIX)) return null;
  try {
    const value: unknown = JSON.parse(
      Buffer.from(
        requestId.slice(REQUEST_ID_PREFIX.length),
        'base64url',
      ).toString('utf8'),
    );
    if (
      typeof value === 'object' &&
      value !== null &&
      'submittedAt' in value &&
      'runsForMs' in value &&
      'videoUrl' in value &&
      typeof value.submittedAt === 'number' &&
      typeof value.runsForMs === 'number' &&
      typeof value.videoUrl === 'string'
    ) {
      return {
        submittedAt: value.submittedAt,
        runsForMs: value.runsForMs,
        videoUrl: value.videoUrl,
      };
    }
  } catch {
    // Falls through: not one of ours.
  }
  return null;
}
