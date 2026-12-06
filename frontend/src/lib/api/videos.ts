import type { Video, UploadVideoOptions } from '@/lib/types';
import { ApiError, baseUrl, parseErrorMessage, request } from './client';

export const uploadVideo = (
  file: File,
  onProgress: (percent: number) => void,
  options: UploadVideoOptions = {},
): Promise<Video> => {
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
};

export const listVideos = (): Promise<Video[]> => {
  return request<Video[]>('/api/videos');
};

export const getVideo = (id: string): Promise<Video> => {
  return request<Video>(`/api/videos/${encodeURIComponent(id)}`);
};

export const deleteVideos = (ids: string[]): Promise<{ count: number }> => {
  return request<{ count: number }>('/api/videos/delete', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
};

export const restoreVideos = (ids: string[]): Promise<{ count: number }> => {
  return request<{ count: number }>('/api/videos/restore', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
};
