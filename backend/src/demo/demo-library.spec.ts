import { promises as fs } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { withTempDir } from '../media/temp-dir.js';
import { DemoLibrary } from './demo-library.js';

async function writeDemo(directory: string, manifest: unknown) {
  await fs.mkdir(path.join(directory, 'videos'));
  for (const name of ['dancer.mp4', 'dancer-neon.mp4', 'dancer-anime.mp4']) {
    await fs.writeFile(path.join(directory, 'videos', name), 'video');
  }
  await fs.writeFile(
    path.join(directory, 'scenarios.json'),
    JSON.stringify(manifest),
  );
}

const dancer = {
  scenarios: [
    {
      id: 'motion-dancer',
      feature: 'Motion transfer',
      prompt: 'Make it neon',
      source: 'dancer.mp4',
      results: ['dancer-neon.mp4', 'dancer-anime.mp4'],
    },
  ],
};

describe('DemoLibrary', () => {
  it('lists scenarios for the presenter without exposing file paths', async () => {
    await withTempDir('variants-demo-test-', async (directory) => {
      await writeDemo(directory, dancer);

      expect(DemoLibrary.load(directory).scenarios()).toEqual([
        {
          id: 'motion-dancer',
          feature: 'Motion transfer',
          prompt: 'Make it neon',
          source: 'dancer.mp4',
          aliases: [],
          resultCount: 2,
        },
      ]);
    });
  });

  it('is empty when there is no demo folder', () => {
    const demo = DemoLibrary.load(
      path.join(import.meta.dirname, 'no-such-dir'),
    );

    expect(demo.size).toBe(0);
    expect(demo.resultsFor('dancer.mp4')).toBeNull();
  });

  it('matches a clip uploaded under one of its other names', async () => {
    await withTempDir('variants-demo-test-', async (directory) => {
      await writeDemo(directory, {
        scenarios: [
          { ...dancer.scenarios[0], aliases: ['-4256291994196416191 (2).mp4'] },
        ],
      });
      const demo = DemoLibrary.load(directory);

      expect(demo.resultsFor('-4256291994196416191 (2).MP4')).toHaveLength(2);
      expect(demo.size).toBe(1);
      expect(demo.scenarios()).toHaveLength(1);
    });
  });

  it('refuses a file name claimed by two scenarios', async () => {
    await withTempDir('variants-demo-test-', async (directory) => {
      await writeDemo(directory, {
        scenarios: [
          dancer.scenarios[0],
          {
            ...dancer.scenarios[0],
            id: 'other',
            source: 'dancer-neon.mp4',
            aliases: ['DANCER.mp4'],
          },
        ],
      });

      expect(() => DemoLibrary.load(directory)).toThrow(/used more than once/);
    });
  });

  it('refuses to boot with a scenario whose clip is missing', async () => {
    await withTempDir('variants-demo-test-', async (directory) => {
      await writeDemo(directory, {
        scenarios: [{ ...dancer.scenarios[0], results: ['missing.mp4'] }],
      });

      expect(() => DemoLibrary.load(directory)).toThrow(
        /missing.*missing\.mp4/,
      );
    });
  });

  it('refuses file names that reach outside the demo folder', async () => {
    await withTempDir('variants-demo-test-', async (directory) => {
      await writeDemo(directory, {
        scenarios: [{ ...dancer.scenarios[0], results: ['../../secret.mp4'] }],
      });

      expect(() => DemoLibrary.load(directory)).toThrow(
        /Invalid demo manifest/,
      );
    });
  });
});
