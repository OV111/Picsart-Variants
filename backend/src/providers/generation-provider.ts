import type { GenerationMode } from '@prisma/client';

export const GENERATION_PROVIDER = Symbol('GENERATION_PROVIDER');

/** Output settings as the user chose them; a model that has no such input ignores them. */
export interface GenerationOutputSettings {
  resolution: '720p' | '1080p';
  aspect: '16:9' | '9:16' | '1:1';
  durationSeconds: number;
  seed: number | null;
}

export interface GenerationRequest {
  model: string;
  mode: GenerationMode;
  prompt: string;
  videoUrl: string;
  referenceImageUrls: string[];
  keepAudio: boolean;
  output: GenerationOutputSettings;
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
 * `isRetryable` separates outages and rate limits (retry later) from requests
 * the provider will never accept (fail the variation now).
 */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly isRetryable: boolean,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

/** Timeouts, rate limits and server errors may succeed later; any other failure will not. */
export function isRetryableHttpStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}
