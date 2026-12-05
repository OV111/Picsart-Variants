import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import type {
  StorageService,
  StoredVideo,
} from '../src/storage/storage.service.js';

/** Keeps "uploaded" files in a local folder, so e2e tests run without Cloudinary. */
export class LocalStorage implements StorageService {
  constructor(private readonly root: string) {}

  async uploadVideo(buffer: Buffer): Promise<StoredVideo> {
    const file = path.join(this.root, `upload-${randomUUID()}.mp4`);
    await fs.writeFile(file, buffer);
    return this.stored(file);
  }

  async downloadVideo(url: string, destination: string): Promise<void> {
    await fs.copyFile(fileURLToPath(url), destination);
  }

  async putVideoFile(filePath: string, key: string): Promise<StoredVideo> {
    return this.stored(await this.put(filePath, key, '.mp4'));
  }

  async putImageFile(filePath: string, key: string): Promise<string> {
    return pathToFileURL(await this.put(filePath, key, '.jpg')).href;
  }

  // Same key, same file: mirrors the overwrite-by-key contract.
  private async put(filePath: string, key: string, extension: string) {
    const file = path.join(this.root, key.replaceAll('/', '_') + extension);
    await fs.copyFile(filePath, file);
    return file;
  }

  private stored(file: string): StoredVideo {
    return {
      publicId: path.basename(file),
      url: pathToFileURL(file).href,
      thumbnailUrl: null,
    };
  }
}
