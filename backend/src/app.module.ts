import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { createPostgresBackend } from 'bullmq';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { type Env, validateEnv } from './config/env.schema.js';
import { DemoModule } from './demo/demo.module.js';
import { HealthModule } from './health/health.module.js';
import { JobsModule } from './jobs/jobs.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import {
  QUEUE_DB_POOL_MAX,
  QUEUE_DB_SCHEMA,
} from './processing/processing.constants.js';
import { ProcessingModule } from './processing/processing.module.js';
import { ReferencesModule } from './references/references.module.js';
import { VideosModule } from './videos/videos.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        backendFactory: createPostgresBackend,
        connection: {
          connectionString: queueConnectionString(
            config.get('DATABASE_URL', { infer: true }),
          ),
          schema: QUEUE_DB_SCHEMA,
          max: QUEUE_DB_POOL_MAX,
          migrate: true,
        },
      }),
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    DemoModule,
    HealthModule,
    JobsModule,
    ProcessingModule,
    ReferencesModule,
    VideosModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

// Prisma's `?schema=` parameter means nothing to node-postgres; BullMQ sets its own search_path.
function queueConnectionString(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.searchParams.delete('schema');
  return url.toString();
}
