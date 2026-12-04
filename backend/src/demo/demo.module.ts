import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import path from 'node:path';
import type { Env } from '../config/env.schema.js';
import { DemoController } from './demo.controller.js';
import { DemoLibrary } from './demo-library.js';

@Module({
  controllers: [DemoController],
  providers: [
    {
      provide: DemoLibrary,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): DemoLibrary => {
        // Prepared results only exist on the mock; on fal the demo prompts would promise
        // results the real model never saw.
        if (config.get('GENERATION_PROVIDER', { infer: true }) !== 'mock') {
          return DemoLibrary.empty();
        }

        const directory = path.resolve(config.get('DEMO_DIR', { infer: true }));
        const demo = DemoLibrary.load(directory);
        new Logger('DemoLibrary').log(
          `Loaded ${demo.size} demo scenario(s) from ${directory}`,
        );
        return demo;
      },
    },
  ],
  exports: [DemoLibrary],
})
export class DemoModule {}
