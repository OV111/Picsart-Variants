import { Controller, Get } from '@nestjs/common';

import { DemoLibrary, type DemoScenarioView } from './demo-library.js';

@Controller('demo')
export class DemoController {
  constructor(private readonly demo: DemoLibrary) {}

  @Get('scenarios')
  list(): { scenarios: DemoScenarioView[] } {
    return { scenarios: this.demo.scenarios() };
  }
}
