import { describe, expect, it } from 'vitest';

import type { VideoMetadata } from '../media/probe/video-probe.service.js';
import { findVideoProblem } from './video-validation.js';

const limits = { minSeconds: 4, maxSeconds: 30 };

const valid: VideoMetadata = {
  hasVideoStream: true,
  durationSeconds: 12,
  width: 1280,
  height: 720,
  fps: 30,
  videoCodec: 'h264',
  hasAudio: true,
  sizeBytes: 1_000_000,
};

describe('findVideoProblem', () => {
  it('accepts a readable video within the duration limits', () => {
    expect(findVideoProblem(valid, limits)).toBeNull();
  });

  it.each([4, 30])('accepts exactly %s s (limits are inclusive)', (seconds) => {
    expect(
      findVideoProblem({ ...valid, durationSeconds: seconds }, limits),
    ).toBeNull();
  });

  it('rejects a file without a video track (e.g. audio only)', () => {
    expect(
      findVideoProblem({ ...valid, hasVideoStream: false }, limits),
    ).toMatch(/no video track/);
  });

  it('rejects an unreadable resolution', () => {
    expect(findVideoProblem({ ...valid, width: null }, limits)).toMatch(
      /resolution/,
    );
  });

  it('rejects an unreadable duration', () => {
    expect(
      findVideoProblem({ ...valid, durationSeconds: null }, limits),
    ).toMatch(/duration/);
  });

  it.each([3.9, 30.1])(
    'rejects %s s with the actual length in the message',
    (seconds) => {
      expect(
        findVideoProblem({ ...valid, durationSeconds: seconds }, limits),
      ).toBe(
        `The video is ${seconds.toFixed(1)} s long; it must be between 4 and 30 s.`,
      );
    },
  );

  it('rejects an aspect ratio the model cannot take, before upload', () => {
    expect(
      findVideoProblem({ ...valid, width: 1600, height: 400 }, limits),
    ).toMatch(/too wide/);
  });

  it('rejects a trim start that leaves under 3 s of video', () => {
    expect(findVideoProblem(valid, limits, 10)).toMatch(
      /Starting at 10.0 s leaves 2.0 s/,
    );
  });

  it('accepts a trim start inside the video', () => {
    expect(findVideoProblem(valid, limits, 5)).toBeNull();
  });
});
