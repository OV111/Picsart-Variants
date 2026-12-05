import {
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { MAX_REFERENCE_BYTES } from './reference-validation.js';
import {
  type ReferenceImageView,
  ReferencesService,
} from './references.service.js';

@Controller('references')
export class ReferencesController {
  constructor(private readonly referencesService: ReferencesService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_REFERENCE_BYTES, files: 1 },
    }),
  )
  upload(
    @UploadedFile() file: Express.Multer.File,
  ): Promise<ReferenceImageView> {
    return this.referencesService.upload(file);
  }
}
