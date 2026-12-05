import { BadRequestException, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  MulterModule,
  type MulterModuleOptions,
} from '@nestjs/platform-express';

import type { Env } from '../config/env.schema.js';
import { MediaModule } from '../media/media.module.js';
import { ProcessingModule } from '../processing/processing.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { VideosController } from './videos.controller.js';
import { VideosService } from './videos.service.js';

@Module({
  imports: [
    MediaModule,
    ProcessingModule,
    StorageModule,
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): MulterModuleOptions => {
        const maxMb = config.get('MAX_UPLOAD_MB', { infer: true });
        const allowedMimeTypes = config
          .get('ALLOWED_VIDEO_MIME', { infer: true })
          .split(',')
          .map((type) => type.trim())
          .filter(Boolean);

        return {
          limits: { fileSize: maxMb * 1024 * 1024 },
          fileFilter: (_request, file, callback) => {
            if (!allowedMimeTypes.includes(file.mimetype)) {
              callback(
                new BadRequestException(
                  `Unsupported video type "${file.mimetype}". Allowed: ${allowedMimeTypes.join(', ')}`,
                ),
                false,
              );
              return;
            }

            callback(null, true);
          },
        };
      },
    }),
  ],
  controllers: [VideosController],
  providers: [VideosService],
})
export class VideosModule {}
