import { Controller, Get } from '@nestjs/common';
import { DemoLibrary } from './demo-library.js';

@Controller('demo')
export class DemoController {
  constructor(private readonly demo: DemoLibrary) {}

  /** Lets "Inspire me" suggest the prompt that matches a prepared demo clip. */
  @Get('scenarios')
  list() {
    return { scenarios: this.demo.scenarios() };
  }
}
