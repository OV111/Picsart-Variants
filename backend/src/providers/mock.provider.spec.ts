import { describe, expect, it } from 'vitest';
import { MockProvider } from './mock.provider.js';

const request = {
  model: 'kling-o1-edit',
  prompt: 'make it snow',
  videoUrl: 'https://cdn.example/source.mp4',
  referenceImageUrls: [],
};

describe('MockProvider', () => {
  it('moves from queued to running to succeeded over time', async () => {
    let now = 0;
    const provider = new MockProvider(() => now);
    const requestId = await provider.submit(request);

    expect(await provider.getStatus(request.model, requestId)).toEqual({
      state: 'queued',
    });

    now = 5_000;
    expect(await provider.getStatus(request.model, requestId)).toEqual({
      state: 'running',
    });

    now = 60_000;
    const done = {
      state: 'succeeded',
      videoUrl: 'https://cdn.example/source.mp4',
    };
    expect(await provider.getStatus(request.model, requestId)).toEqual(done);
    // A repeated poll (e.g. after a worker crash) must give the same answer.
    expect(await provider.getStatus(request.model, requestId)).toEqual(done);
  });

  it('fails requests it has no record of', async () => {
    const provider = new MockProvider();

    const status = await provider.getStatus(request.model, 'mock-unknown');

    expect(status.state).toBe('failed');
  });
});
