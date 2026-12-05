import { promises as fs } from 'node:fs';

import { BadRequestException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../prisma/prisma.service.js';
import type { StorageService } from '../storage/storage.service.js';
import { ReferencesService } from './references.service.js';

function pngHeader(width: number, height: number): Buffer {
  const header = Buffer.alloc(33);
  Buffer.from('89504e470d0a1a0a', 'hex').copy(header, 0);
  header.writeUInt32BE(13, 8);
  header.write('IHDR', 12, 'ascii');
  header.writeUInt32BE(width, 16);
  header.writeUInt32BE(height, 20);
  return header;
}

function fileOf(buffer: Buffer): Express.Multer.File {
  return { buffer, size: buffer.length } as Express.Multer.File;
}

describe('ReferencesService.upload', () => {
  const putImageFile = vi.fn<StorageService['putImageFile']>();
  const create = vi.fn();
  let service: ReferencesService;

  beforeEach(() => {
    putImageFile.mockReset();
    create.mockReset();
    const storage = { putImageFile } as unknown as StorageService;
    const prisma = {
      referenceImage: { create },
    } as unknown as PrismaService;
    service = new ReferencesService(prisma, storage);
  });

  it('stores a valid image under a references/ key and returns its view', async () => {
    const image = pngHeader(800, 600);
    putImageFile.mockImplementation(async (filePath) => {
      // The temp file must hold exactly the uploaded bytes while storage reads it.
      expect(await fs.readFile(filePath)).toEqual(image);
      return 'https://res.cloudinary.com/demo/references/abc.png';
    });
    create.mockImplementation(({ data }) =>
      Promise.resolve({ id: 'ref_1', createdAt: new Date(), ...data }),
    );

    const view = await service.upload(fileOf(image));

    expect(view).toEqual({
      id: 'ref_1',
      url: 'https://res.cloudinary.com/demo/references/abc.png',
      width: 800,
      height: 600,
    });
    expect(putImageFile.mock.calls[0][1]).toMatch(
      /^references\/[0-9a-f-]{36}$/,
    );
    expect(create.mock.calls[0][0].data).toMatchObject({
      mimeType: 'image/png',
      sizeBytes: image.length,
      storageKey: putImageFile.mock.calls[0][1],
    });
  });

  it('rejects a missing file', async () => {
    await expect(service.upload(undefined)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('never stores an invalid image', async () => {
    await expect(service.upload(fileOf(pngHeader(100, 100)))).rejects.toThrow(
      /at least 300 px/,
    );

    expect(putImageFile).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });
});
