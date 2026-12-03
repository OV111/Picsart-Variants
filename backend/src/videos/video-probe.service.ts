import { Injectable } from '@nestjs/common';
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import ffprobeStatic from 'ffprobe-static';

const execFileAsync = promisify(execFile);

export interface VideoMetadata {
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  sizeBytes: number | null;
}

interface FfprobeStream {
  codec_type?: string;
  width?: number;
  height?: number;
  duration?: string;
}

interface FfprobeFormat {
  duration?: string;
  size?: string;
}

interface FfprobeResult {
  streams?: FfprobeStream[];
  format?: FfprobeFormat;
}

@Injectable()
export class VideoProbeService {
  private readonly ffprobePath = ffprobeStatic.path;

  async probe(buffer: Buffer, filename: string): Promise<VideoMetadata> {
    const directory = await fs.mkdtemp(
      path.join(os.tmpdir(), 'variants-probe-'),
    );
    const extension = path.extname(filename) || '.mp4';
    const filePath = path.join(directory, `input${extension}`);

    try {
      await fs.writeFile(filePath, buffer);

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
        { maxBuffer: 16 * 1024 * 1024 },
      );

      const data = JSON.parse(stdout) as FfprobeResult;
      const videoStream = data.streams?.find(
        (stream) => stream.codec_type === 'video',
      );
      const duration = Number(data.format?.duration ?? videoStream?.duration);
      const size = Number(data.format?.size ?? buffer.length);

      return {
        durationSeconds:
          Number.isFinite(duration) && duration > 0 ? duration : null,
        width: videoStream?.width ?? null,
        height: videoStream?.height ?? null,
        sizeBytes: Number.isFinite(size) && size > 0 ? size : buffer.length,
      };
    } finally {
      await fs.rm(directory, { recursive: true, force: true });
    }
  }
}
