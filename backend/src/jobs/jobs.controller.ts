import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';

import { z } from 'zod';

import type { JobPage, JobView } from './job-view.js';
import {
  type CreateJobBody,
  createJobSchema,
  type ListJobsQuery,
  listJobsSchema,
  type RegenerateVariationBody,
  regenerateVariationSchema,
} from './jobs.schema.js';
import { JobsService } from './jobs.service.js';

@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  create(
    @Body({ schema: createJobSchema }) body: CreateJobBody,
  ): Promise<JobView> {
    return this.jobsService.create(body);
  }

  @Get()
  list(
    @Query({ schema: listJobsSchema }) query: ListJobsQuery,
  ): Promise<JobPage> {
    return this.jobsService.list(query);
  }

  @Get(':id')
  findOne(@Param('id', { schema: z.cuid() }) id: string): Promise<JobView> {
    return this.jobsService.findOne(id);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(@Param('id', { schema: z.cuid() }) id: string): Promise<JobView> {
    return this.jobsService.cancel(id);
  }

  /** 202: the variation is queued again; 409 while it is still generating. */
  @Post(':id/variations/:variationId/regenerate')
  @HttpCode(HttpStatus.ACCEPTED)
  regenerate(
    @Param('id', { schema: z.cuid() }) id: string,
    @Param('variationId', { schema: z.cuid() }) variationId: string,
    @Body({ schema: regenerateVariationSchema }) body: RegenerateVariationBody,
  ): Promise<JobView> {
    return this.jobsService.regenerate(id, variationId, body);
  }
}
