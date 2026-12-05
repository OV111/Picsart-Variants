import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';

import { GenerationRecoveryService } from './generation-recovery.service.js';
import { RECOVERY_INTERVAL_MS } from './generation.constants.js';

@Injectable()
export class GenerationRecoveryScheduler {
  private readonly logger = new Logger(GenerationRecoveryScheduler.name);
  private isRunning = false;

  constructor(private readonly recovery: GenerationRecoveryService) {}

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
        'Generation recovery sweep failed; will retry next interval',
        error instanceof Error ? error.stack : String(error),
      );
    } finally {
      this.isRunning = false;
    }
  }
}
