import { ConfigService } from '@nestjs/config';

import type { Env } from '../../config/env.schema.js';
import {
  GENERATION_MODELS,
  isGenerationModelId,
} from '../generation-models.js';
import {
  type GenerationProvider,
  type GenerationRequest,
  type GenerationStatus,
  isRetryableHttpStatus,
  ProviderError,
} from '../generation-provider.js';

const QUEUE_BASE_URL = 'https://queue.fal.run';
const ERROR_BODY_PREVIEW_CHARS = 500;

interface FalSubmitResponse {
  request_id?: string;
}

interface FalStatusResponse {
  status: 'IN_QUEUE' | 'IN_PROGRESS' | 'COMPLETED';
  error?: string;
}

interface FalVideoResult {
  video?: { url?: string };
}

/** Talks to fal.ai's queue REST API: submit returns at once, status is polled. */
export class FalProvider implements GenerationProvider {
  private readonly apiKey: string;
  private readonly timeoutMs: number;

  constructor(config: ConfigService<Env, true>) {
    this.apiKey = config.get('FAL_KEY', { infer: true });
    this.timeoutMs = config.get('FAL_REQUEST_TIMEOUT_MS', { infer: true });
  }

  async submit(request: GenerationRequest): Promise<string> {
    const endpointId = resolveEndpoint(request.model);
    const input = {
      prompt: request.prompt,
      video_url: request.videoUrl,
      image_urls: request.referenceImageUrls,
      keep_audio: request.keepAudio,
    };

    const response = await this.call(`${QUEUE_BASE_URL}/${endpointId}`, {
      method: 'POST',
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      throw await toProviderError(response, 'submit');
    }

    // fal.ai may already have queued (and will bill) a request whose answer we cannot read,
    // so retrying the submit could pay for the same generation twice.
    const body = await readJson<FalSubmitResponse>(response, 'submit', false);
    if (typeof body.request_id !== 'string' || !body.request_id) {
      throw new ProviderError('fal.ai submit returned no request id', false);
    }
    return body.request_id;
  }

  async getStatus(
    modelId: string,
    requestId: string,
  ): Promise<GenerationStatus> {
    const app = toAppPath(resolveEndpoint(modelId));
    const requestUrl = `${QUEUE_BASE_URL}/${app}/requests/${encodeURIComponent(requestId)}`;

    const statusResponse = await this.call(`${requestUrl}/status`);
    if (!statusResponse.ok) {
      throw await toProviderError(statusResponse, 'status');
    }

    const status = await readJson<FalStatusResponse>(
      statusResponse,
      'status',
      true,
    );
    if (status.status === 'IN_QUEUE') return { state: 'queued' };
    if (status.status === 'IN_PROGRESS') return { state: 'running' };
    if (status.error) return { state: 'failed', error: status.error };

    const resultResponse = await this.call(requestUrl);
    if (!resultResponse.ok) {
      const error = await toProviderError(resultResponse, 'result');
      // A 4xx on a completed request is the model rejecting the input (e.g. a
      // content-policy or validation failure): a final answer, not an outage.
      if (!error.isRetryable) return { state: 'failed', error: error.message };
      throw error;
    }

    const result = await readJson<FalVideoResult>(
      resultResponse,
      'result',
      true,
    );
    const videoUrl = result.video?.url;
    if (!videoUrl) {
      return { state: 'failed', error: 'fal.ai returned no video' };
    }

    return { state: 'succeeded', videoUrl };
  }

  private async call(url: string, init: RequestInit = {}): Promise<Response> {
    try {
      return await fetch(url, {
        ...init,
        headers: {
          Authorization: `Key ${this.apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new ProviderError(`fal.ai unreachable: ${reason}`, true);
    }
  }
}

function resolveEndpoint(modelId: string): string {
  if (!isGenerationModelId(modelId)) {
    throw new ProviderError(`Unknown generation model "${modelId}"`, false);
  }
  const { endpointId } = GENERATION_MODELS[modelId];
  if (!endpointId) {
    throw new ProviderError(`"${modelId}" is not available on fal.ai`, false);
  }
  return endpointId;
}

// fal serves status and result under owner/app only; the full endpoint path answers 405.
function toAppPath(endpointId: string): string {
  return endpointId.split('/').slice(0, 2).join('/');
}

async function toProviderError(
  response: Response,
  operation: string,
): Promise<ProviderError> {
  const detail = await readErrorDetail(response);

  return new ProviderError(
    `fal.ai ${operation} failed (${response.status}): ${detail}`,
    isRetryableHttpStatus(response.status),
  );
}

// A 2xx that is not JSON came from something in between (a proxy page, a cut-off body),
// not from fal.ai's answer about the generation.
async function readJson<T>(
  response: Response,
  operation: string,
  isRetryable: boolean,
): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new ProviderError(
      `fal.ai ${operation} returned an unreadable response: ${reason}`,
      isRetryable,
    );
  }
}

async function readErrorDetail(response: Response): Promise<string> {
  const text = await response.text().catch(() => '');
  try {
    const body = JSON.parse(text) as { detail?: unknown };
    if (typeof body.detail === 'string') return body.detail;
    if (body.detail !== undefined) return JSON.stringify(body.detail);
  } catch {
    // Not JSON; fall through to the raw body.
  }
  return text.slice(0, ERROR_BODY_PREVIEW_CHARS) || response.statusText;
}
