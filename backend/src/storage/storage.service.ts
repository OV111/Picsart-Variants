export const STORAGE_SERVICE = Symbol('STORAGE_SERVICE');

export interface UploadVideoOptions {
  filename: string;
  mimeType: string;
}

export interface StoredVideo {
  publicId: string;
  url: string;
  thumbnailUrl: string | null;
}

export interface StorageService {
  uploadVideo(
    buffer: Buffer,
    options: UploadVideoOptions,
  ): Promise<StoredVideo>;

  /** Streams a stored video to a local file. */
  downloadVideo(url: string, destination: string): Promise<void>;

  /**
   * Uploads a local file under a fixed key, replacing whatever is stored there,
   * so a retried job overwrites its own output instead of leaving duplicates.
   */
  putVideoFile(filePath: string, key: string): Promise<StoredVideo>;

  /** Same overwrite-by-key contract as putVideoFile, for images. Returns the public URL. */
  putImageFile(filePath: string, key: string): Promise<string>;
}
