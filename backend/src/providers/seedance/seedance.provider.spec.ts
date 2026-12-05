import type { ConfigService } from '@nestjs/config';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Env } from '../../config/env.schema.js';
import type { GenerationRequest } from '../generation-provider.js';
import { SeedanceProvider } from './seedance.provider.js';

const BASE_URL = 'https://ark.example.com/api/v3';
const TASKS_URL = `${BASE_URL}/contents/generations/tasks`;

function createProvider(): SeedanceProvider {
  const values = {
    SEEDANCE_API_KEY: 'ark-key',
    // A trailing slash in the env must not produce "//contents".
    SEEDANCE_BASE_URL: `${BASE_URL}/`,
    SEEDANCE_MODEL_ID: 'dreamina-seedance-2-5-260628',
    SEEDANCE_REQUEST_TIMEOUT_MS: 5_000,
  };
  const config = {
    get: (key: keyof typeof values) => values[key],
  } as unknown as ConfigService<Env, true>;
  return new SeedanceProvider(config);
}

function request(
  overrides: Partial<GenerationRequest> = {},
): GenerationRequest {
  return {
    model: 'seedance-2.5',
    mode: 'OBJECT_SWAP',
    prompt: 'Replace the car with @Image1.',
    videoUrl: 'https://cdn.example/source.mp4',
    referenceImageUrls: ['https://cdn.example/truck.png'],
    keepAudio: true,
    output: {
      resolution: '1080p',
      aspect: '9:16',
      durationSeconds: 10,
      seed: null,
    },
    sourceFilename: 'clip.mp4',
    ...overrides,
  };
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('SeedanceProvider', () => {
  const fetchMock = vi.fn<typeof fetch>();
  let provider: SeedanceProvider;

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    provider = createProvider();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  function sentBody(): Record<string, unknown> {
    return JSON.parse(fetchMock.mock.calls[0][1]?.body as string) as Record<
      string,
      unknown
    >;
  }

  describe('submit', () => {
    it('sends an object swap as an edit task that keeps the source frame and length', async () => {
      fetchMock.mockResolvedValueOnce(json(200, { id: 'cgt-1' }));

      await expect(provider.submit(request())).resolves.toBe('cgt-1');

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe(TASKS_URL);
      expect(init?.method).toBe('POST');
      expect(init?.headers).toMatchObject({ Authorization: 'Bearer ark-key' });
      expect(sentBody()).toEqual({
        model: 'dreamina-seedance-2-5-260628',
        content: [
          {
            type: 'text',
            text: 'Video edit of @Video1. Replace the car with @Image1.',
          },
          {
            type: 'video_url',
            video_url: { url: 'https://cdn.example/source.mp4' },
            role: 'reference_video',
          },
          {
            type: 'image_url',
            image_url: { url: 'https://cdn.example/truck.png' },
            role: 'reference_image',
          },
        ],
        omni_reference_task_type: 'edit',
        ratio: 'adaptive',
        duration: -1,
        resolution: '1080p',
        generate_audio: true,
        watermark: false,
      });
    });

    it('sends a motion transfer as a reference task with the chosen format and seed', async () => {
      fetchMock.mockResolvedValueOnce(json(200, { id: 'cgt-2' }));

      await provider.submit(
        request({
          mode: 'MOTION_TRANSFER',
          prompt: 'A robot dancing on Mars.',
          referenceImageUrls: [],
          keepAudio: false,
          output: {
            resolution: '720p',
            aspect: '9:16',
            durationSeconds: 5,
            seed: 7,
          },
        }),
      );

      const body = sentBody();
      expect(body).toMatchObject({
        omni_reference_task_type: 'reference',
        ratio: '9:16',
        duration: 5,
        resolution: '720p',
        generate_audio: false,
        seed: 7,
      });
      const [text, video] = body.content as { text?: string }[];
      expect(text.text).toMatch(/^Recreate the motion.*@Video1/);
      expect(text.text).toMatch(/A robot dancing on Mars\.$/);
      expect(video).toMatchObject({ role: 'reference_video' });
    });

    it('rejects a model Seedance does not serve without calling it', async () => {
      await expect(
        provider.submit(request({ model: 'kling-o1-edit' })),
      ).rejects.toMatchObject({ isRetryable: false });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([429, 500, 503])('marks a %i as retryable', async (status) => {
      fetchMock.mockResolvedValueOnce(
        json(status, { error: { code: 'X', message: 'busy' } }),
      );

      await expect(provider.submit(request())).rejects.toMatchObject({
        isRetryable: true,
      });
    });

    it('fails for good on a rejected request and keeps the reason', async () => {
      fetchMock.mockResolvedValueOnce(
        json(400, {
          error: {
            code: 'InvalidParameter.TaskTypeConstraint',
            message: 'duration must be -1',
          },
        }),
      );

      await expect(provider.submit(request())).rejects.toMatchObject({
        isRetryable: false,
        message:
          'Seedance submit failed (400): duration must be -1 (InvalidParameter.TaskTypeConstraint)',
      });
    });

    it('does not retry a submit whose answer cannot be read, since the task may exist', async () => {
      fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 200 }));

      await expect(provider.submit(request())).rejects.toMatchObject({
        isRetryable: false,
      });
    });

    it('treats a network failure as retryable', async () => {
      fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));

      await expect(provider.submit(request())).rejects.toMatchObject({
        isRetryable: true,
      });
    });
  });

  describe('getStatus', () => {
    it.each([
      ['queued', { state: 'queued' }],
      ['running', { state: 'running' }],
    ])('reports a %s task', async (status, expected) => {
      fetchMock.mockResolvedValueOnce(json(200, { id: 'cgt-1', status }));

      await expect(
        provider.getStatus('seedance-2.5', 'cgt-1'),
      ).resolves.toEqual(expected);
      expect(fetchMock.mock.calls[0][0]).toBe(`${TASKS_URL}/cgt-1`);
    });

    it('returns the video of a succeeded task', async () => {
      fetchMock.mockResolvedValueOnce(
        json(200, {
          id: 'cgt-1',
          status: 'succeeded',
          content: { video_url: 'https://ark.example.com/out.mp4' },
        }),
      );

      await expect(
        provider.getStatus('seedance-2.5', 'cgt-1'),
      ).resolves.toEqual({
        state: 'succeeded',
        videoUrl: 'https://ark.example.com/out.mp4',
      });
    });

    it('fails a succeeded task that has no video', async () => {
      fetchMock.mockResolvedValueOnce(
        json(200, { status: 'succeeded', content: {} }),
      );

      await expect(
        provider.getStatus('seedance-2.5', 'cgt-1'),
      ).resolves.toMatchObject({ state: 'failed' });
    });

    it('passes the reason of a failed task on', async () => {
      fetchMock.mockResolvedValueOnce(
        json(200, {
          status: 'failed',
          error: {
            code: 'InputVideoSensitiveContentDetected',
            message: 'The input video may contain a real person',
          },
        }),
      );

      await expect(
        provider.getStatus('seedance-2.5', 'cgt-1'),
      ).resolves.toEqual({
        state: 'failed',
        error:
          'The input video may contain a real person (InputVideoSensitiveContentDetected)',
      });
    });

    it.each(['expired', 'cancelled'])(
      'reports an %s task as failed',
      async (status) => {
        fetchMock.mockResolvedValueOnce(json(200, { status }));

        await expect(
          provider.getStatus('seedance-2.5', 'cgt-1'),
        ).resolves.toMatchObject({ state: 'failed' });
      },
    );

    it('fails for good on a status it does not know', async () => {
      fetchMock.mockResolvedValueOnce(json(200, { status: 'paused' }));

      await expect(
        provider.getStatus('seedance-2.5', 'cgt-1'),
      ).rejects.toMatchObject({ isRetryable: false });
    });

    it('retries a status call that hit an outage', async () => {
      fetchMock.mockResolvedValueOnce(json(502, {}));

      await expect(
        provider.getStatus('seedance-2.5', 'cgt-1'),
      ).rejects.toMatchObject({ isRetryable: true });
    });
  });
});
