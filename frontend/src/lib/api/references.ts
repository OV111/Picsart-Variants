import { ApiError, baseUrl, parseErrorMessage } from './client';

/** A reference image stored by the backend (POST /api/references, 201). */
export interface UploadedReference {
  id: string;
  url: string;
  width: number;
  height: number;
}

/**
 * Upload ONE reference image (multipart field "file"). Upload several in parallel.
 * 400 carries a user-facing message; 413 means over 10 MB.
 */
export async function uploadReference(file: File, signal?: AbortSignal): Promise<UploadedReference> {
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
}
