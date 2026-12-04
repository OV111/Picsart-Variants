/** Local (pre-upload) video helpers. Everything resolves null instead of throwing. */

export interface LocalVideoMeta {
  duration: number;
  width: number;
  height: number;
}

function loadVideo(file: File, timeoutMs: number): Promise<{ video: HTMLVideoElement; url: string } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (ok) resolve({ video, url });
      else {
        URL.revokeObjectURL(url);
        resolve(null);
      }
    };
    const timer = window.setTimeout(() => finish(false), timeoutMs);
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    video.onloadedmetadata = () => finish(Number.isFinite(video.duration) && video.duration > 0);
    video.onerror = () => finish(false);
    video.src = url;
  });
}

function release(video: HTMLVideoElement, url: string) {
  video.removeAttribute('src');
  video.load();
  URL.revokeObjectURL(url);
}

/** Duration and size of a local file, read in the browser before uploading. */
export async function readVideoMeta(file: File, timeoutMs = 5000): Promise<LocalVideoMeta | null> {
  const loaded = await loadVideo(file, timeoutMs);
  if (!loaded) return null;
  const { video, url } = loaded;
  const meta = { duration: video.duration, width: video.videoWidth, height: video.videoHeight };
  release(video, url);
  return meta;
}

function seek(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      video.removeEventListener('seeked', done);
      resolve();
    };
    video.addEventListener('seeked', done);
    video.currentTime = time;
  });
}

/**
 * Evenly spaced still frames of a local video (JPEG data URLs) for a filmstrip.
 * Frames are taken at the middle of each slice.
 */
export async function captureFrames(
  file: File,
  count: number,
  frameHeight = 72,
  signal?: AbortSignal,
): Promise<string[]> {
  const loaded = await loadVideo(file, 8000);
  if (!loaded) return [];
  const { video, url } = loaded;
  const canvas = document.createElement('canvas');
  const ratio = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9;
  canvas.height = frameHeight;
  canvas.width = Math.round(frameHeight * ratio);
  const context = canvas.getContext('2d');
  const frames: string[] = [];

  try {
    for (let index = 0; index < count && context; index += 1) {
      if (signal?.aborted) break;
      await seek(video, ((index + 0.5) / count) * video.duration);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL('image/jpeg', 0.7));
    }
  } catch {
    // Some codecs can't be drawn; return what we have.
  } finally {
    release(video, url);
  }
  return frames;
}

/** Pixel size of a local image, or null if the browser can't decode it. */
export async function readImageSize(file: File): Promise<{ width: number; height: number } | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return null;
  }
}
