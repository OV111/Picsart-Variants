export const GENERATION_PROVIDER = Symbol('GENERATION_PROVIDER');

export interface GenerationRequest {
  model: string;
  prompt: string;
  videoUrl: string;
  referenceImageUrls: string[];
  /** The name the user uploaded; only the mock reads it, to find a prepared demo result. */
  sourceFilename: string;
}

export type GenerationStatus =
  | { state: 'queued' }
  | { state: 'running' }
  | { state: 'succeeded'; videoUrl: string }
  | { state: 'failed'; error: string };

export interface GenerationProvider {
  /** Starts a generation and returns the provider's request id. */
  submit(request: GenerationRequest): Promise<string>;
  getStatus(model: string, requestId: string): Promise<GenerationStatus>;
}

/**
 * A provider call that did not get an answer about the generation itself.
 * `retryable` separates outages and rate limits (retry later) from requests
 * the provider will never accept (fail the variation now).
 */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}
