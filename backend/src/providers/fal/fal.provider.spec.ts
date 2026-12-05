import type { ConfigService } from '@nestjs/config';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Env } from '../../config/env.schema.js';
import { ProviderError } from '../generation-provider.js';
import { FalProvider } from './fal.provider.js';

const MODEL = 'kling-o1-edit';
const STATUS_URL =
  'https://queue.fal.run/fal-ai/kling-video/requests/req-1/status';
const RESULT_URL = 'https://queue.fal.run/fal-ai/kling-video/requests/req-1';

function createProvider(): FalProvider {
  const values = { FAL_KEY: 'test-key', FAL_REQUEST_TIMEOUT_MS: 5_000 };
  const config = {
    get: (key: keyof typeof values) => values[key],
  } as unknown as ConfigService<Env, true>;
  return new FalProvider(config);
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('FalProvider', () => {
  const fetchMock = vi.fn<typeof fetch>();
  let provider: FalProvider;

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    provider = createProvider();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  describe('submit', () => {
    it('posts the model input to the full endpoint and returns the request id', async () => {
      fetchMock.mockResolvedValueOnce(json(200, { request_id: 'req-1' }));

      const requestId = await provider.submit({
        model: MODEL,
        prompt: 'make it snow',
        videoUrl: 'https://cdn.example/video.mp4',
        referenceImageUrls: ['https://cdn.example/ref.png'],
        keepAudio: true,
        mode: 'OBJECT_SWAP' as const,
        output: {
          resolution: '720p' as const,
          aspect: '16:9' as const,
          durationSeconds: 5,
          seed: null,
        },
        sourceFilename: 'clip.mp4',
      });

      expect(requestId).toBe('req-1');
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe(
        'https://queue.fal.run/fal-ai/kling-video/o1/video-to-video/edit',
      );
      expect(init?.method).toBe('POST');
      expect(init?.headers).toMatchObject({ Authorization: 'Key test-key' });
      expect(JSON.parse(init?.body as string)).toEqual({
        prompt: 'make it snow',
        video_url: 'https://cdn.example/video.mp4',
        image_urls: ['https://cdn.example/ref.png'],
        keep_audio: true,
      });
    });

    it('drops the soundtrack when the user muted the result', async () => {
      fetchMock.mockResolvedValueOnce(json(200, { request_id: 'req-1' }));

      await provider.submit({
        model: MODEL,
        prompt: 'make it snow',
        videoUrl: 'https://cdn.example/video.mp4',
        referenceImageUrls: [],
        keepAudio: false,
        mode: 'OBJECT_SWAP' as const,
        output: {
          resolution: '720p' as const,
          aspect: '16:9' as const,
          durationSeconds: 5,
          seed: null,
        },
        sourceFilename: 'clip.mp4',
      });

      const [, init] = fetchMock.mock.calls[0];
      expect(JSON.parse(init?.body as string)).toMatchObject({
        keep_audio: false,
      });
    });

    it('marks a rejected input as not retryable', async () => {
      fetchMock.mockResolvedValueOnce(
        json(422, { detail: 'video_url: duration must be at most 10s' }),
      );

      const error = await provider
        .submit({
          model: MODEL,
          prompt: 'p',
          videoUrl: 'u',
          referenceImageUrls: [],
          keepAudio: true,
          mode: 'OBJECT_SWAP' as const,
          output: {
            resolution: '720p' as const,
            aspect: '16:9' as const,
            durationSeconds: 5,
            seed: null,
          },
          sourceFilename: 'clip.mp4',
        })
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ProviderError);
      expect(error).toMatchObject({ isRetryable: false });
      expect((error as Error).message).toContain('at most 10s');
    });

    it.each([429, 500, 503])('marks HTTP %i as retryable', async (status) => {
      fetchMock.mockResolvedValueOnce(json(status, {}));

      await expect(
        provider.submit({
          model: MODEL,
          prompt: 'p',
          videoUrl: 'u',
          referenceImageUrls: [],
          keepAudio: true,
          mode: 'OBJECT_SWAP' as const,
          output: {
            resolution: '720p' as const,
            aspect: '16:9' as const,
            durationSeconds: 5,
            seed: null,
          },
          sourceFilename: 'clip.mp4',
        }),
      ).rejects.toMatchObject({ isRetryable: true });
    });

    it('marks a network failure or timeout as retryable', async () => {
      fetchMock.mockRejectedValueOnce(
        new DOMException('The operation timed out.', 'TimeoutError'),
      );

      await expect(
        provider.submit({
          model: MODEL,
          prompt: 'p',
          videoUrl: 'u',
          referenceImageUrls: [],
          keepAudio: true,
          mode: 'OBJECT_SWAP' as const,
          output: {
            resolution: '720p' as const,
            aspect: '16:9' as const,
            durationSeconds: 5,
            seed: null,
          },
          sourceFilename: 'clip.mp4',
        }),
      ).rejects.toMatchObject({ isRetryable: true });
    });

    // fal.ai may have accepted (and billed) the request, so a retry could pay twice.
    it.each([
      ['a non-JSON body', new Response('<html>Bad gateway</html>')],
      ['no request id', json(200, {})],
    ])(
      'does not retry a successful submit with %s',
      async (_case, response) => {
        fetchMock.mockResolvedValueOnce(response);

        const error = await provider
          .submit({
            model: MODEL,
            prompt: 'p',
            videoUrl: 'u',
            referenceImageUrls: [],
            keepAudio: true,
            mode: 'OBJECT_SWAP' as const,
            output: {
              resolution: '720p' as const,
              aspect: '16:9' as const,
              durationSeconds: 5,
              seed: null,
            },
            sourceFilename: 'clip.mp4',
          })
          .catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(ProviderError);
        expect(error).toMatchObject({ isRetryable: false });
      },
    );

    it('rejects an unknown model without calling fal.ai', async () => {
      await expect(
        provider.submit({
          model: 'runway-aleph',
          prompt: 'p',
          videoUrl: 'u',
          referenceImageUrls: [],
          keepAudio: true,
          mode: 'OBJECT_SWAP' as const,
          output: {
            resolution: '720p' as const,
            aspect: '16:9' as const,
            durationSeconds: 5,
            seed: null,
          },
          sourceFilename: 'clip.mp4',
        }),
      ).rejects.toMatchObject({ isRetryable: false });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('rejects a model fal.ai does not serve without calling it', async () => {
      await expect(
        provider.submit({
          model: 'seedance-2.5',
          prompt: 'p',
          videoUrl: 'u',
          referenceImageUrls: [],
          keepAudio: true,
          mode: 'OBJECT_SWAP' as const,
          output: {
            resolution: '720p' as const,
            aspect: '16:9' as const,
            durationSeconds: 5,
            seed: null,
          },
          sourceFilename: 'clip.mp4',
        }),
      ).rejects.toMatchObject({
        isRetryable: false,
        message: '"seedance-2.5" is not available on fal.ai',
      });
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('getStatus', () => {
    it('polls the owner/app status URL, not the full endpoint path', async () => {
      fetchMock.mockResolvedValueOnce(json(200, { status: 'IN_QUEUE' }));

      await expect(provider.getStatus(MODEL, 'req-1')).resolves.toEqual({
        state: 'queued',
      });
      expect(fetchMock.mock.calls[0][0]).toBe(STATUS_URL);
    });

    it('reports a running request', async () => {
      fetchMock.mockResolvedValueOnce(json(200, { status: 'IN_PROGRESS' }));

      await expect(provider.getStatus(MODEL, 'req-1')).resolves.toEqual({
        state: 'running',
      });
    });

    it('fetches the result once completed', async () => {
      fetchMock
        .mockResolvedValueOnce(json(200, { status: 'COMPLETED' }))
        .mockResolvedValueOnce(
          json(200, { video: { url: 'https://fal.media/out.mp4' } }),
        );

      await expect(provider.getStatus(MODEL, 'req-1')).resolves.toEqual({
        state: 'succeeded',
        videoUrl: 'https://fal.media/out.mp4',
      });
      expect(fetchMock.mock.calls[1][0]).toBe(RESULT_URL);
    });

    it('reports a generation that completed with an error as failed', async () => {
      fetchMock.mockResolvedValueOnce(
        json(200, { status: 'COMPLETED', error: 'Content policy violation' }),
      );

      await expect(provider.getStatus(MODEL, 'req-1')).resolves.toEqual({
        state: 'failed',
        error: 'Content policy violation',
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('treats a 4xx result as a failed generation', async () => {
      fetchMock
        .mockResolvedValueOnce(json(200, { status: 'COMPLETED' }))
        .mockResolvedValueOnce(json(422, { detail: 'unsafe content' }));

      const status = await provider.getStatus(MODEL, 'req-1');

      expect(status.state).toBe('failed');
      expect(status).toMatchObject({
        error: expect.stringContaining('unsafe'),
      });
    });

    it('throws a retryable error when the result fetch hits an outage', async () => {
      fetchMock
        .mockResolvedValueOnce(json(200, { status: 'COMPLETED' }))
        .mockResolvedValueOnce(json(502, {}));

      await expect(provider.getStatus(MODEL, 'req-1')).rejects.toMatchObject({
        isRetryable: true,
      });
    });

    it('throws a retryable error when the status body is not JSON', async () => {
      fetchMock.mockResolvedValueOnce(new Response('<html>Bad gateway</html>'));

      const error = await provider
        .getStatus(MODEL, 'req-1')
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ProviderError);
      expect(error).toMatchObject({ isRetryable: true });
    });

    it('throws a retryable error when the result body is not JSON', async () => {
      fetchMock
        .mockResolvedValueOnce(json(200, { status: 'COMPLETED' }))
        .mockResolvedValueOnce(new Response('truncated {"vid'));

      const error = await provider
        .getStatus(MODEL, 'req-1')
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(ProviderError);
      expect(error).toMatchObject({ isRetryable: true });
    });

    it('fails a completed result that carries no video', async () => {
      fetchMock
        .mockResolvedValueOnce(json(200, { status: 'COMPLETED' }))
        .mockResolvedValueOnce(json(200, {}));

      await expect(provider.getStatus(MODEL, 'req-1')).resolves.toEqual({
        state: 'failed',
        error: 'fal.ai returned no video',
      });
    });
  });
});
