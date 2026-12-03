import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { FalProvider } from './fal.provider.js';
import {
  GENERATION_PROVIDER,
  type GenerationProvider,
} from './generation-provider.js';
import { MockProvider } from './mock.provider.js';

@Module({
  providers: [
    {
      provide: GENERATION_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): GenerationProvider =>
        config.get('GENERATION_PROVIDER', { infer: true }) === 'fal'
          ? new FalProvider(config)
          : new MockProvider(),
    },
  ],
  exports: [GENERATION_PROVIDER],
})
export class ProvidersModule {}
