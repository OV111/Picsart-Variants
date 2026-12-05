import { spawn } from 'node:child_process';

import { Injectable } from '@nestjs/common';

import ffmpegStatic from 'ffmpeg-static';

// ffmpeg-static ships ESM typings for a CommonJS module; at runtime the default import is the path.
const FFMPEG_PATH = ffmpegStatic as unknown as string | null;

// FFmpeg writes progress to stderr for the whole run; only the end explains a failure.
const STDERR_TAIL_BYTES = 4_000;

export class FfmpegError extends Error {}

@Injectable()
export class FfmpegService {
  run(args: string[], { timeoutMs }: { timeoutMs: number }): Promise<void> {
    if (!FFMPEG_PATH) {
      return Promise.reject(
        new FfmpegError('No ffmpeg binary is available for this platform.'),
      );
    }

    return new Promise((resolve, reject) => {
      const child = spawn(
        FFMPEG_PATH,
        ['-hide_banner', '-nostdin', '-y', ...args],
        { stdio: ['ignore', 'ignore', 'pipe'] },
      );
      let stderr = '';
      let hasTimedOut = false;

      const timer = setTimeout(() => {
        hasTimedOut = true;
        child.kill('SIGKILL');
      }, timeoutMs);

      child.stderr.setEncoding('utf8');
      child.stderr.on('data', (chunk: string) => {
        stderr = (stderr + chunk).slice(-STDERR_TAIL_BYTES);
      });

      child.on('error', (error) => {
        clearTimeout(timer);
        reject(new FfmpegError(`ffmpeg could not start: ${error.message}`));
      });

      child.on('close', (code) => {
        clearTimeout(timer);

        if (hasTimedOut) {
          reject(new FfmpegError(`ffmpeg timed out after ${timeoutMs} ms`));
        } else if (code === 0) {
          resolve();
        } else {
          reject(
            new FfmpegError(
              `ffmpeg exited with code ${code}: ${stderr.trim()}`,
            ),
          );
        }
      });
    });
  }
}
