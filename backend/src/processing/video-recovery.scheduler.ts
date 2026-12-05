import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';

import { RECOVERY_INTERVAL_MS } from './processing.constants.js';
import { VideoRecoveryService } from './video-recovery.service.js';

@Injectable()
export class VideoRecoveryScheduler {
  private readonly logger = new Logger(VideoRecoveryScheduler.name);
  private isRunning = false;

  constructor(private readonly recovery: VideoRecoveryService) {}

  // @Interval does not wait for the previous run, so a slow sweep must not overlap itself.
  @Interval(RECOVERY_INTERVAL_MS)
  async sweep(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    try {
      await this.recovery.recover();
    } catch (error) {
      this.logger.error(
        'Video recovery sweep failed; will retry next interval',
        error instanceof Error ? error.stack : String(error),
      );
    } finally {
      this.isRunning = false;
    }
  }
}
