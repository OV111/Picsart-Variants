import { Controller, Get } from '@nestjs/common';

import { type CatalogView, CatalogService } from './catalog.service.js';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  getCatalog(): CatalogView {
    return this.catalog.getCatalog();
  }
}
