import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Runs `work` in a fresh temp directory that is removed afterwards, even when `work` throws. */
export async function withTempDir<T>(
  prefix: string,
  work: (directory: string) => Promise<T>,
): Promise<T> {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), prefix));

  try {
    return await work(directory);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}
