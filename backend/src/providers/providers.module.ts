import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from '../config/env.schema.js';
import { DemoLibrary } from '../demo/demo-library.js';
import { DemoModule } from '../demo/demo.module.js';
import { StorageModule } from '../storage/storage.module.js';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../storage/storage.service.js';
import { FalProvider } from './fal/fal.provider.js';
import {
  GENERATION_PROVIDER,
  type GenerationProvider,
} from './generation-provider.js';
import { MockProvider } from './mock/mock.provider.js';
import { SeedanceProvider } from './seedance/seedance.provider.js';

@Module({
  imports: [DemoModule, StorageModule],
  providers: [
    {
      provide: GENERATION_PROVIDER,
      inject: [ConfigService, STORAGE_SERVICE, DemoLibrary],
      useFactory: (
        config: ConfigService<Env, true>,
        storage: StorageService,
        demo: DemoLibrary,
      ): GenerationProvider => {
        switch (config.get('GENERATION_PROVIDER', { infer: true })) {
          case 'seedance':
            return new SeedanceProvider(config);
          case 'fal':
            return new FalProvider(config);
          case 'mock':
            return new MockProvider(storage, demo);
        }
      },
    },
  ],
  exports: [GENERATION_PROVIDER],
})
export class ProvidersModule {}
