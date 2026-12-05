import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { ProvidersModule } from '../providers/providers.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { GenerationRecoveryScheduler } from './generation-recovery.scheduler.js';
import { GenerationRecoveryService } from './generation-recovery.service.js';
import {
  GENERATION_JOB_OPTIONS,
  GENERATION_QUEUE,
} from './generation.constants.js';
import { GenerationProcessor } from './generation.processor.js';
import { GenerationService } from './generation.service.js';
import { JobStatusService } from './job-status.service.js';

@Module({
  imports: [
    ProvidersModule,
    StorageModule,
    BullModule.registerQueue({
      name: GENERATION_QUEUE,
      defaultJobOptions: GENERATION_JOB_OPTIONS,
    }),
  ],
  providers: [
    GenerationProcessor,
    GenerationRecoveryScheduler,
    GenerationRecoveryService,
    GenerationService,
    JobStatusService,
  ],
  exports: [BullModule, JobStatusService],
})
export class GenerationModule {}
