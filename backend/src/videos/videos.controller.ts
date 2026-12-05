import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import type { Video } from '@prisma/client';
import { z } from 'zod';

import {
  type UploadVideoBody,
  uploadVideoSchema,
} from './upload-video.schema.js';
import { type VideoIdsBody, videoIdsSchema } from './video-ids.schema.js';
import { VideosService } from './videos.service.js';

@Controller('videos')
export class VideosController {
  constructor(private readonly videosService: VideosService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @UseInterceptors(FileInterceptor('file'))
  upload(
    @UploadedFile() file: Express.Multer.File,
    @Body({ schema: uploadVideoSchema }) body: UploadVideoBody,
  ): Promise<Video> {
    return this.videosService.upload(
      file,
      body.trimStartSeconds,
      body.trimLengthSeconds,
    );
  }

  @Get()
  findAll(): Promise<Video[]> {
    return this.videosService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', { schema: z.cuid() }) id: string): Promise<Video> {
    return this.videosService.findOne(id);
  }

  // POST with a body rather than DELETE: a list of ids doesn't fit in a path.
  @Post('delete')
  @HttpCode(HttpStatus.OK)
  remove(
    @Body({ schema: videoIdsSchema }) body: VideoIdsBody,
  ): Promise<{ count: number }> {
    return this.videosService.remove(body.ids);
  }

  @Post('restore')
  @HttpCode(HttpStatus.OK)
  restore(
    @Body({ schema: videoIdsSchema }) body: VideoIdsBody,
  ): Promise<{ count: number }> {
    return this.videosService.restore(body.ids);
  }
}
