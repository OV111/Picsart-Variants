import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import Joi from 'joi';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { VideosModule } from './videos/videos.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'test', 'production')
          .default('development'),
        PORT: Joi.number().port().default(3000),
        FRONTEND_ORIGIN: Joi.string()
          .uri()
          .default('http://localhost:5173'),
        DATABASE_URL: Joi.string().required(),
        FAL_KEY: Joi.string().allow('').optional(),
        CLOUDINARY_CLOUD_NAME: Joi.string().allow('').optional(),
        CLOUDINARY_API_KEY: Joi.string().allow('').optional(),
        CLOUDINARY_API_SECRET: Joi.string().allow('').optional(),
        CLOUDINARY_FOLDER: Joi.string().default('picsart-variants'),
        MAX_UPLOAD_MB: Joi.number().positive().default(100),
        ALLOWED_VIDEO_MIME: Joi.string().default(
          'video/mp4,video/quicktime,video/webm',
        ),
      }),
    }),
    PrismaModule,
    HealthModule,
    VideosModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
