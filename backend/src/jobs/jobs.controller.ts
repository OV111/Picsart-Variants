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
import {
  type CreateJobBody,
  createJobSchema,
  type ListJobsQuery,
  listJobsSchema,
} from './jobs.schema.js';
import { JobsService } from './jobs.service.js';

@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  create(@Body({ schema: createJobSchema }) body: CreateJobBody) {
    return this.jobsService.create(body);
  }

  @Get()
  list(@Query({ schema: listJobsSchema }) query: ListJobsQuery) {
    return this.jobsService.list(query);
  }

  @Get(':id')
  findOne(@Param('id', { schema: z.cuid() }) id: string) {
    return this.jobsService.findOne(id);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(@Param('id', { schema: z.cuid() }) id: string) {
    return this.jobsService.cancel(id);
  }
}
