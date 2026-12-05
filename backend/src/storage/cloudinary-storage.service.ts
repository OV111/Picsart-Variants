import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';

import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';

import type { Env } from '../config/env.schema.js';
import type {
  StorageService,
  StoredVideo,
  UploadVideoOptions,
} from './storage.service.js';

const TRANSFER_TIMEOUT_MS = 2 * 60_000;

@Injectable()
export class CloudinaryStorageService implements StorageService {
  private readonly folder: string;
  private readonly isConfigured: boolean;

  constructor(config: ConfigService<Env, true>) {
    const cloudName = config.get('CLOUDINARY_CLOUD_NAME', { infer: true });
    const apiKey = config.get('CLOUDINARY_API_KEY', { infer: true });
    const apiSecret = config.get('CLOUDINARY_API_SECRET', { infer: true });

    this.isConfigured = Boolean(cloudName && apiKey && apiSecret);
    this.folder = config.get('CLOUDINARY_FOLDER', { infer: true });

    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
  }

  async uploadVideo(
    buffer: Buffer,
    _options: UploadVideoOptions,
  ): Promise<StoredVideo> {
    this.assertConfigured();

    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        {
          resource_type: 'video',
          folder: this.folder,
          use_filename: true,
          unique_filename: true,
          timeout: TRANSFER_TIMEOUT_MS,
        },
        (error, uploaded) => {
          if (error || !uploaded) {
            reject(error ?? new Error('Cloudinary upload returned no result'));
            return;
          }
          resolve(uploaded);
        },
      );

      upload.end(buffer);
    });

    return this.toStoredVideo(result);
  }

  async downloadVideo(url: string, destination: string): Promise<void> {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(TRANSFER_TIMEOUT_MS),
    });

    if (!response.ok || !response.body) {
      // An unread body keeps the pooled connection busy until garbage collection.
      await response.body?.cancel();
      throw new Error(`Downloading ${url} failed with HTTP ${response.status}`);
    }

    await pipeline(
      Readable.fromWeb(response.body as ReadableStream),
      createWriteStream(destination),
    );
  }

  async putVideoFile(filePath: string, key: string): Promise<StoredVideo> {
    this.assertConfigured();

    const result = await cloudinary.uploader.upload(filePath, {
      resource_type: 'video',
      public_id: `${this.folder}/${key}`,
      overwrite: true,
      // Without invalidation the CDN keeps serving the previous attempt's file.
      invalidate: true,
      timeout: TRANSFER_TIMEOUT_MS,
    });

    return this.toStoredVideo(result);
  }

  async putImageFile(filePath: string, key: string): Promise<string> {
    this.assertConfigured();

    const result = await cloudinary.uploader.upload(filePath, {
      resource_type: 'image',
      public_id: `${this.folder}/${key}`,
      overwrite: true,
      invalidate: true,
      timeout: TRANSFER_TIMEOUT_MS,
    });

    return result.secure_url;
  }

  private assertConfigured(): void {
    if (!this.isConfigured) {
      throw new ServiceUnavailableException(
        'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.',
      );
    }
  }

  private toStoredVideo(result: UploadApiResponse): StoredVideo {
    return {
      publicId: result.public_id,
      url: result.secure_url,
      thumbnailUrl: cloudinary.url(result.public_id, {
        resource_type: 'video',
        format: 'jpg',
        secure: true,
      }),
    };
  }
}
