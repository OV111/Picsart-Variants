import { ApiError, baseUrl, parseErrorMessage } from './client';
import type { UploadedReference } from '@/lib/types';

export const uploadReference = async (file: File, signal?: AbortSignal): Promise<UploadedReference> => {
  const form = new FormData();
  form.append('file', file);

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/references`, { method: 'POST', body: form, signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError('Could not reach the API. Is the backend running?', 0);
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const fallback =
      response.status === 413 ? 'That image is over 10 MB.' : `Upload failed (${response.status})`;
    throw new ApiError(parseErrorMessage(body, fallback), response.status);
  }
  return (await response.json()) as UploadedReference;
};
