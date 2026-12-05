import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

import { Injectable } from '@nestjs/common';

import ffprobeStatic from 'ffprobe-static';

import { withTempDir } from '../temp-dir.js';

const execFileAsync = promisify(execFile);

const PROBE_TIMEOUT_MS = 30_000;
const MAX_PROBE_OUTPUT_BYTES = 16 * 1024 * 1024;

export interface VideoMetadata {
  hasVideoStream: boolean;
  durationSeconds: number | null;
  /** Display size: already swapped for videos recorded with a 90°/270° rotation. */
  width: number | null;
  height: number | null;
  fps: number | null;
  videoCodec: string | null;
  hasAudio: boolean;
  sizeBytes: number | null;
}

export class UnreadableVideoError extends Error {
  constructor(cause: unknown) {
    super('The file could not be read as a video.', { cause });
  }
}

interface FfprobeStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  duration?: string;
  avg_frame_rate?: string;
  r_frame_rate?: string;
  side_data_list?: { rotation?: number }[];
  tags?: { rotate?: string };
}

interface FfprobeResult {
  streams?: FfprobeStream[];
  format?: { duration?: string; size?: string };
}

@Injectable()
export class VideoProbeService {
  private readonly ffprobePath = ffprobeStatic.path;

  async probe(buffer: Buffer, filename: string): Promise<VideoMetadata> {
    const extension = path.extname(filename) || '.mp4';

    return withTempDir('variants-probe-', async (directory) => {
      const filePath = path.join(directory, `input${extension}`);
      await fs.writeFile(filePath, buffer);
      return this.probeFile(filePath);
    });
  }

  async probeFile(filePath: string): Promise<VideoMetadata> {
    const { size } = await fs.stat(filePath);
    return toMetadata(await this.runFfprobe(filePath), size);
  }

  private async runFfprobe(filePath: string): Promise<FfprobeResult> {
    try {
      const { stdout } = await execFileAsync(
        this.ffprobePath,
        [
          '-v',
          'quiet',
          '-print_format',
          'json',
          '-show_format',
          '-show_streams',
          filePath,
        ],
        { maxBuffer: MAX_PROBE_OUTPUT_BYTES, timeout: PROBE_TIMEOUT_MS },
      );
      return JSON.parse(stdout) as FfprobeResult;
    } catch (error) {
      throw new UnreadableVideoError(error);
    }
  }
}

function toMetadata(data: FfprobeResult, fallbackSize: number): VideoMetadata {
  const video = data.streams?.find((stream) => stream.codec_type === 'video');
  const duration = positiveOrNull(
    Number(data.format?.duration ?? video?.duration),
  );
  const size = positiveOrNull(Number(data.format?.size));
  const isRotated = Math.abs(readRotation(video)) % 180 === 90;

  return {
    hasVideoStream: Boolean(video),
    durationSeconds: duration,
    width: (isRotated ? video?.height : video?.width) ?? null,
    height: (isRotated ? video?.width : video?.height) ?? null,
    fps:
      parseFrameRate(video?.avg_frame_rate) ??
      parseFrameRate(video?.r_frame_rate),
    videoCodec: video?.codec_name ?? null,
    hasAudio:
      data.streams?.some((stream) => stream.codec_type === 'audio') ?? false,
    sizeBytes: size ?? fallbackSize,
  };
}

// Newer containers carry rotation in the display matrix, older ones in a `rotate` tag.
function readRotation(stream: FfprobeStream | undefined): number {
  const fromMatrix = stream?.side_data_list?.find(
    (entry) => entry.rotation !== undefined,
  )?.rotation;
  return fromMatrix ?? Number(stream?.tags?.rotate ?? 0);
}

// ffprobe reports rates as fractions ("30000/1001"); "0/0" means unknown.
function parseFrameRate(value: string | undefined): number | null {
  if (!value) return null;
  const [numerator, denominator] = value.split('/').map(Number);
  return positiveOrNull(denominator ? numerator / denominator : numerator);
}

function positiveOrNull(value: number): number | null {
  return Number.isFinite(value) && value > 0 ? value : null;
}
