import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { MediaModule } from '../media/media.module.js';
import { StorageModule } from '../storage/storage.module.js';
import {
  VIDEO_PROCESSING_JOB_OPTIONS,
  VIDEO_PROCESSING_QUEUE,
} from './processing.constants.js';
import { VideoProcessingProcessor } from './video-processing.processor.js';
import { VideoProcessingService } from './video-processing.service.js';
import { VideoRecoveryScheduler } from './video-recovery.scheduler.js';
import { VideoRecoveryService } from './video-recovery.service.js';

@Module({
  imports: [
    MediaModule,
    StorageModule,
    BullModule.registerQueue({
      name: VIDEO_PROCESSING_QUEUE,
      defaultJobOptions: VIDEO_PROCESSING_JOB_OPTIONS,
    }),
  ],
  providers: [
    VideoProcessingProcessor,
    VideoProcessingService,
    VideoRecoveryService,
    VideoRecoveryScheduler,
  ],
  exports: [BullModule],
})
export class ProcessingModule {}
