import { Controller, Get } from '@nestjs/common';

import { DemoLibrary, type DemoScenarioView } from './demo-library.js';

@Controller('demo')
export class DemoController {
  constructor(private readonly demo: DemoLibrary) {}

  /** Lets "Inspire me" suggest the prompt that matches a prepared demo clip. */
  @Get('scenarios')
  list(): { scenarios: DemoScenarioView[] } {
    return { scenarios: this.demo.scenarios() };
  }
}
