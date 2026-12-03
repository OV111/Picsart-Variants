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
}
