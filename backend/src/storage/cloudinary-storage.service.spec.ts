import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Env } from '../config/env.schema.js';
import { CloudinaryStorageService } from './cloudinary-storage.service.js';

const cloudinary = vi.hoisted(() => ({
  config: vi.fn(),
  url: vi.fn(() => 'https://cdn.example/thumb.jpg'),
  uploader: { upload: vi.fn(), upload_stream: vi.fn() },
}));

vi.mock('cloudinary', () => ({ v2: cloudinary }));

const CREDENTIALS = {
  CLOUDINARY_CLOUD_NAME: 'cloud',
  CLOUDINARY_API_KEY: 'key',
  CLOUDINARY_API_SECRET: 'secret',
  CLOUDINARY_FOLDER: 'picsart-variants',
};

function createService(env: Record<string, string> = CREDENTIALS) {
  const config = { get: (key: string) => env[key] };
  return new CloudinaryStorageService(
    config as unknown as ConfigService<Env, true>,
  );
}

const uploaded = {
  public_id: 'picsart-variants/generations/var_1',
  secure_url: 'https://cdn.example/var_1.mp4',
};

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('CloudinaryStorageService', () => {
  it('refuses to upload without credentials instead of failing inside Cloudinary', async () => {
    const storage = createService({});

    await expect(storage.putVideoFile('/tmp/a.mp4', 'k')).rejects.toThrow(
      ServiceUnavailableException,
    );
    await expect(storage.putImageFile('/tmp/a.jpg', 'k')).rejects.toThrow(
      ServiceUnavailableException,
    );
    await expect(
      storage.uploadVideo(Buffer.from('x'), {
        filename: 'a.mp4',
        mimeType: 'video/mp4',
      }),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(cloudinary.uploader.upload).not.toHaveBeenCalled();
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  it('stores a file under a fixed key and invalidates the CDN, so a retry replaces it', async () => {
    cloudinary.uploader.upload.mockResolvedValue(uploaded);

    const stored = await createService({
      ...CREDENTIALS,
      CLOUDINARY_FOLDER: 'variants-test',
    }).putVideoFile('/tmp/result.mp4', 'generations/var_1');

    expect(cloudinary.uploader.upload).toHaveBeenCalledWith(
      '/tmp/result.mp4',
      expect.objectContaining({
        resource_type: 'video',
        public_id: 'variants-test/generations/var_1',
        overwrite: true,
        invalidate: true,
      }),
    );
    expect(stored).toEqual({
      publicId: uploaded.public_id,
      url: uploaded.secure_url,
      thumbnailUrl: 'https://cdn.example/thumb.jpg',
    });
  });

  it('stores an image under a fixed key and returns its URL', async () => {
    cloudinary.uploader.upload.mockResolvedValue({
      secure_url: 'https://cdn.example/poster.jpg',
    });

    const url = await createService().putImageFile('/tmp/p.jpg', 'v/poster');

    expect(url).toBe('https://cdn.example/poster.jpg');
    expect(cloudinary.uploader.upload).toHaveBeenCalledWith(
      '/tmp/p.jpg',
      expect.objectContaining({
        resource_type: 'image',
        public_id: 'picsart-variants/v/poster',
      }),
    );
  });

  describe('uploadVideo', () => {
    type Callback = (error: unknown, result?: unknown) => void;

    function streamResponds(error: unknown, result?: unknown) {
      const end = vi.fn();
      cloudinary.uploader.upload_stream.mockImplementation(
        (_options: unknown, callback: Callback) => ({
          end: (buffer: Buffer) => {
            end(buffer);
            callback(error, result);
          },
        }),
      );
      return end;
    }

    const upload = () =>
      createService().uploadVideo(Buffer.from('video-bytes'), {
        filename: 'clip.mp4',
        mimeType: 'video/mp4',
      });

    it('streams the buffer and returns where it was stored', async () => {
      const end = streamResponds(undefined, uploaded);

      await expect(upload()).resolves.toMatchObject({
        url: uploaded.secure_url,
      });
      expect(end).toHaveBeenCalledWith(Buffer.from('video-bytes'));
    });

    it('rejects with the Cloudinary error', async () => {
      streamResponds(new Error('quota exceeded'));

      await expect(upload()).rejects.toThrow('quota exceeded');
    });

    it('rejects when Cloudinary reports neither an error nor a result', async () => {
      streamResponds(undefined, undefined);

      await expect(upload()).rejects.toThrow(
        'Cloudinary upload returned no result',
      );
    });
  });

  describe('downloadVideo', () => {
    async function tempFile() {
      const directory = await fs.mkdtemp(
        path.join(os.tmpdir(), 'storage-spec-'),
      );
      return {
        file: path.join(directory, 'video.mp4'),
        cleanup: () => fs.rm(directory, { recursive: true, force: true }),
      };
    }

    it('writes the response body to the destination', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response('video-bytes')),
      );
      const { file, cleanup } = await tempFile();

      try {
        await createService().downloadVideo('https://cdn.example/v.mp4', file);
        await expect(fs.readFile(file, 'utf8')).resolves.toBe('video-bytes');
      } finally {
        await cleanup();
      }
    });

    it('fails on an HTTP error and releases the connection', async () => {
      const response = new Response('gone', { status: 404 });
      const cancel = vi.spyOn(response.body!, 'cancel');
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));

      await expect(
        createService().downloadVideo('https://cdn.example/v.mp4', '/unused'),
      ).rejects.toThrow('failed with HTTP 404');
      expect(cancel).toHaveBeenCalled();
    });
  });
});
