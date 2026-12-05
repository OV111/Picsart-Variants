import type { Video } from '@/lib/types';
import { ApiError, baseUrl, parseErrorMessage, request } from './client';

export interface UploadVideoOptions {
  /** Where the kept window starts in the original clip (seconds, ≥ 0). */
  trimStartSeconds?: number;
  /** How long the kept window runs (3 s up to the model's maximum); omitted keeps the maximum. */
  trimLengthSeconds?: number;
}

export function uploadVideo(
  file: File,
  onProgress: (percent: number) => void,
  options: UploadVideoOptions = {},
): Promise<Video> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${baseUrl}/api/videos`);

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as Video);
        } catch {
          reject(new ApiError('Invalid response from server', xhr.status));
        }
        return;
      }

      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        body = null;
      }

      reject(
        new ApiError(
          parseErrorMessage(body, `Upload failed (${xhr.status})`),
          xhr.status,
        ),
      );
    });

    xhr.addEventListener('error', () => {
      reject(
        new ApiError('Could not reach the API. Is the backend running?', 0),
      );
    });

    const form = new FormData();
    form.append('file', file);
    if (options.trimStartSeconds !== undefined) {
      form.append('trimStartSeconds', String(Math.max(0, options.trimStartSeconds)));
    }
    if (options.trimLengthSeconds !== undefined) {
      form.append('trimLengthSeconds', String(options.trimLengthSeconds));
    }
    xhr.send(form);
  });
}

export function listVideos(): Promise<Video[]> {
  return request<Video[]>('/api/videos');
}

export function getVideo(id: string): Promise<Video> {
  return request<Video>(`/api/videos/${encodeURIComponent(id)}`);
}

/** Hides videos from the library; their generations stay. Undo with `restoreVideos`. */
export function deleteVideos(ids: string[]): Promise<{ count: number }> {
  return request<{ count: number }>('/api/videos/delete', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}

export function restoreVideos(ids: string[]): Promise<{ count: number }> {
  return request<{ count: number }>('/api/videos/restore', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}
