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

const ERROR_BODY_PREVIEW_CHARS = 500;

/*
 * The source clip is always the only video in the request, so the prompt calls it @Video1.
 * Reference images keep the @Image1… numbering the prompt builder gave them.
 */

// Seedance's edit task only runs when the prompt asks for an edit in words.
const OBJECT_SWAP_PREFIX = 'Video edit of @Video1.';

// There is no dedicated motion-transfer task: a reference task told to take only the motion.
const MOTION_TRANSFER_PREFIX =
  'Recreate the motion, timing and camera movement of @Video1 exactly. Take nothing else from @Video1: subjects, setting and look come from the description below.';

// Seedance picks reference vs edit from the prompt; a declared 'reference' that it reads as an
// edit fails mid-run (TaskTypeMismatch). 'auto' lets it decide, and a prompt it reads as an
// edit is then refused at submit, unbilled, with a message naming ratio and duration.
type TaskType = 'edit' | 'auto';

type ContentItem =
  | { type: 'text'; text: string }
  | {
      type: 'video_url';
      video_url: { url: string };
      role: 'reference_video';
    }
  | {
      type: 'image_url';
      image_url: { url: string };
      role: 'reference_image';
    };

interface CreateTaskBody {
  model: string;
  content: ContentItem[];
  omni_reference_task_type: TaskType;
  ratio: string;
  duration: number;
  resolution: string;
  generate_audio: boolean;
  watermark: boolean;
  seed?: number;
}

interface TaskResponse {
  status?: string;
  content?: { video_url?: string };
  error?: { code?: string; message?: string } | null;
}

/**
 * Seedance on BytePlus ModelArk: a task is created, then polled until it settles.
 * Object swap is Seedance's video edit; motion transfer is a reference task on the clip.
 */
export class SeedanceProvider implements GenerationProvider {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly modelId: string;
  private readonly timeoutMs: number;

  constructor(config: ConfigService<Env, true>) {
    this.apiKey = config.get('SEEDANCE_API_KEY', { infer: true });
    this.baseUrl = config
      .get('SEEDANCE_BASE_URL', { infer: true })
      .replace(/\/+$/, '');
    this.modelId = config.get('SEEDANCE_MODEL_ID', { infer: true });
    this.timeoutMs = config.get('SEEDANCE_REQUEST_TIMEOUT_MS', {
      infer: true,
    });
  }

  async submit(request: GenerationRequest): Promise<string> {
    if (
      !isGenerationModelId(request.model) ||
      GENERATION_MODELS[request.model].provider !== 'seedance'
    ) {
      throw new ProviderError(
        `"${request.model}" is not available on Seedance`,
        false,
      );
    }

    const response = await this.call(
      `${this.baseUrl}/contents/generations/tasks`,
      {
        method: 'POST',
        body: JSON.stringify(this.toTaskBody(request)),
      },
    );

    if (!response.ok) {
      throw await toProviderError(response, 'submit');
    }

    // The task may already exist (and be billed) even if its answer is unreadable, so a
    // retry could pay for the same generation twice.
    const body = await readJson<{ id?: unknown }>(response, 'submit', false);
    if (typeof body.id !== 'string' || !body.id) {
      throw new ProviderError('Seedance submit returned no task id', false);
    }
    return body.id;
  }

  async getStatus(_model: string, taskId: string): Promise<GenerationStatus> {
    const response = await this.call(
      `${this.baseUrl}/contents/generations/tasks/${encodeURIComponent(taskId)}`,
    );
    if (!response.ok) {
      throw await toProviderError(response, 'status');
    }

    const task = await readJson<TaskResponse>(response, 'status', true);
    switch (task.status) {
      case 'queued':
        return { state: 'queued' };
      case 'running':
        return { state: 'running' };
      case 'succeeded': {
        const videoUrl = task.content?.video_url;
        return videoUrl
          ? { state: 'succeeded', videoUrl }
          : { state: 'failed', error: 'Seedance returned no video' };
      }
      case 'failed':
        return { state: 'failed', error: describeTaskError(task.error) };
      case 'expired':
        return { state: 'failed', error: 'Seedance task expired' };
      case 'cancelled':
        return { state: 'failed', error: 'Seedance task was cancelled' };
      default:
        // Retrying cannot turn an answer we do not understand into one we do.
        throw new ProviderError(
          `Seedance returned an unknown task status "${String(task.status)}"`,
          false,
        );
    }
  }

  private toTaskBody(request: GenerationRequest): CreateTaskBody {
    const isEdit = request.mode === 'OBJECT_SWAP';
    const { output } = request;

    return {
      model: this.modelId,
      content: [
        {
          type: 'text',
          text: `${isEdit ? OBJECT_SWAP_PREFIX : MOTION_TRANSFER_PREFIX} ${request.prompt}`,
        },
        {
          type: 'video_url',
          video_url: { url: request.videoUrl },
          role: 'reference_video',
        },
        ...request.referenceImageUrls.map((url): ContentItem => ({
          type: 'image_url',
          image_url: { url },
          role: 'reference_image',
        })),
      ],
      omni_reference_task_type: isEdit ? 'edit' : 'auto',
      // An edit keeps the source's frame and length; Seedance rejects anything else.
      ratio: isEdit ? 'adaptive' : output.aspect,
      duration: isEdit ? -1 : output.durationSeconds,
      resolution: output.resolution,
      generate_audio: request.keepAudio,
      watermark: false,
      ...(output.seed === null ? {} : { seed: output.seed }),
    };
  }

  private async call(url: string, init: RequestInit = {}): Promise<Response> {
    try {
      return await fetch(url, {
        ...init,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new ProviderError(`Seedance unreachable: ${reason}`, true);
    }
  }
}

function describeTaskError(error: TaskResponse['error']): string {
  if (!error?.message) return 'Seedance generation failed';
  return error.code ? `${error.message} (${error.code})` : error.message;
}

async function toProviderError(
  response: Response,
  operation: string,
): Promise<ProviderError> {
  const detail = await readErrorDetail(response);

  return new ProviderError(
    `Seedance ${operation} failed (${response.status}): ${detail}`,
    isRetryableHttpStatus(response.status),
  );
}

// A 2xx that is not JSON came from something in between (a proxy page, a cut-off body).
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
      `Seedance ${operation} returned an unreadable response: ${reason}`,
      isRetryable,
    );
  }
}

async function readErrorDetail(response: Response): Promise<string> {
  const text = await response.text().catch(() => '');
  try {
    const body = JSON.parse(text) as TaskResponse;
    if (body.error?.message) return describeTaskError(body.error);
  } catch {
    // Not JSON; fall through to the raw body.
  }
  return text.slice(0, ERROR_BODY_PREVIEW_CHARS) || response.statusText;
}
