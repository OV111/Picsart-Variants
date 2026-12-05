import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

import { BadRequestException, Inject, Injectable } from '@nestjs/common';

import { withTempDir } from '../media/temp-dir.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../storage/storage.service.js';
import { inspectReferenceImage } from './reference-validation.js';

export interface ReferenceImageView {
  id: string;
  url: string;
  width: number;
  height: number;
}

@Injectable()
export class ReferencesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
  ) {}

  async upload(
    file: Express.Multer.File | undefined,
  ): Promise<ReferenceImageView> {
    if (!file?.buffer?.length) {
      throw new BadRequestException(
        'An image file is required (multipart form field "file").',
      );
    }

    const inspection = inspectReferenceImage(file.buffer);
    if (!inspection.ok) {
      throw new BadRequestException(inspection.problem);
    }

    const storageKey = `references/${randomUUID()}`;
    const url = await withTempDir('reference-', async (directory) => {
      const filePath = path.join(directory, 'image');
      await fs.writeFile(filePath, file.buffer);
      return this.storage.putImageFile(filePath, storageKey);
    });

    const { width, height, mimeType } = inspection.image;
    const reference = await this.prisma.referenceImage.create({
      data: {
        url,
        storageKey,
        width,
        height,
        mimeType,
        sizeBytes: file.buffer.length,
      },
    });

    return {
      id: reference.id,
      url: reference.url,
      width: reference.width,
      height: reference.height,
    };
  }
}
