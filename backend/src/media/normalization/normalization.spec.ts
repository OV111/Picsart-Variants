import { describe, expect, it } from 'vitest';

import type { VideoMetadata } from '../probe/video-probe.service.js';
import {
  findOutputProblem,
  normalizationArgs,
  planNormalization,
  UnprocessableVideoError,
} from './normalization.js';

function metadata(overrides: Partial<VideoMetadata> = {}): VideoMetadata {
  return {
    hasVideoStream: true,
    durationSeconds: 12,
    width: 1920,
    height: 1080,
    fps: 30,
    videoCodec: 'h264',
    hasAudio: true,
    sizeBytes: 5_000_000,
    ...overrides,
  };
}

describe('planNormalization', () => {
  it.each([
    ['downscales 1080p landscape', 1920, 1080, 1280, 720],
    ['upscales small landscape (the model needs ≥720)', 640, 360, 1280, 720],
    ['keeps portrait orientation', 1080, 1920, 720, 1280],
    ['rounds odd results to even sizes', 853, 480, 1280, 720],
    ['handles square video', 500, 500, 720, 720],
  ])('%s', (_name, width, height, expectedWidth, expectedHeight) => {
    expect(planNormalization(metadata({ width, height }))).toMatchObject({
      width: expectedWidth,
      height: expectedHeight,
    });
  });

  it('always caps the output at 10 s, starting at 0 by default', () => {
    expect(planNormalization(metadata())).toMatchObject({
      startSeconds: 0,
      maxSeconds: 10,
    });
  });

  it('starts the window at the requested offset', () => {
    expect(planNormalization(metadata(), 7.5).startSeconds).toBe(7.5);
  });

  it('accepts a start that leaves exactly 3 s', () => {
    expect(() =>
      planNormalization(metadata({ durationSeconds: 12 }), 9),
    ).not.toThrow();
  });

  it.each([
    ['leaves less than 3 s', 9.5],
    ['is past the end', 20],
    ['is negative', -1],
  ])('rejects a start that %s', (_name, start) => {
    expect(() =>
      planNormalization(metadata({ durationSeconds: 12 }), start),
    ).toThrow(UnprocessableVideoError);
  });

  it('keeps only the picked length when the user chose a shorter part', () => {
    expect(planNormalization(metadata(), 2, 4.5)).toMatchObject({
      startSeconds: 2,
      maxSeconds: 4.5,
    });
  });

  it.each([
    ['shorter than 3 s', 2.5],
    ['longer than the model takes', 12],
  ])('rejects a picked length %s', (_name, length) => {
    expect(() => planNormalization(metadata(), 0, length)).toThrow(
      UnprocessableVideoError,
    );
  });

  it.each([
    [29.97, 29.97],
    [24, 24],
    [60, 60],
    [15, 30],
    [120, 30],
    [null, 30],
  ])('maps a source rate of %s fps to %s fps', (fps, expected) => {
    expect(planNormalization(metadata({ fps })).fps).toBe(expected);
  });

  it('rejects an aspect ratio whose long side would exceed 2160 px', () => {
    expect(() =>
      planNormalization(metadata({ width: 3200, height: 1000 })),
    ).toThrow(UnprocessableVideoError);
  });

  it('accepts exactly 3:1, the widest ratio that fits', () => {
    expect(
      planNormalization(metadata({ width: 2160, height: 720 })),
    ).toMatchObject({ width: 2160, height: 720 });
  });

  it('rejects a video with no readable resolution', () => {
    expect(() => planNormalization(metadata({ width: null }))).toThrow(
      UnprocessableVideoError,
    );
  });
});

describe('normalizationArgs', () => {
  it('seeks before the input so the cut is fast, then limits the output length', () => {
    const args = normalizationArgs(
      'in.mov',
      'out.mp4',
      planNormalization(metadata(), 4),
    );

    expect(args.slice(0, 6)).toEqual(['-ss', '4', '-i', 'in.mov', '-t', '10']);
    expect(args.at(-1)).toBe('out.mp4');
  });
});

describe('findOutputProblem', () => {
  const output = metadata({ width: 1280, height: 720, durationSeconds: 10 });

  it('accepts an output inside the model limits', () => {
    expect(findOutputProblem(output)).toBeNull();
  });

  it('rejects an output shorter than 3 s', () => {
    expect(findOutputProblem({ ...output, durationSeconds: 2.5 })).toMatch(
      /at least 3 s/,
    );
  });

  it('rejects an output whose short side is under 720 px', () => {
    expect(findOutputProblem({ ...output, height: 700 })).toMatch(/720 px/);
  });

  it('rejects an output over 200 MB', () => {
    expect(
      findOutputProblem({ ...output, sizeBytes: 201 * 1024 * 1024 }),
    ).toMatch(/200 MB/);
  });
});
