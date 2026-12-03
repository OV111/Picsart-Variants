import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import {
  GENERATION_JOB_OPTIONS,
  GENERATION_QUEUE,
} from './generation.constants.js';

@Module({
  imports: [
    BullModule.registerQueue({
      name: GENERATION_QUEUE,
      defaultJobOptions: GENERATION_JOB_OPTIONS,
    }),
  ],
  exports: [BullModule],
})
export class GenerationModule {}
