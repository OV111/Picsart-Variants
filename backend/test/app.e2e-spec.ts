import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import request from 'supertest';
import { App } from 'supertest/types.js';

import { AppModule } from './../src/app.module.js';

// Boots the real app (config, database, queues) and checks it answers.
// The global /api prefix is set in main.ts, so routes here have no prefix.
describe('App (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('reports itself healthy with the database up', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect((response) => {
        expect(response.body).toMatchObject({ status: 'ok', database: 'up' });
      });
  });

  it('serves the catalog the composer loads first', () => {
    return request(app.getHttpServer())
      .get('/catalog')
      .expect(200)
      .expect((response) => {
        expect(response.body.models[0].id).toBe('kling-o1-edit');
      });
  });

  afterEach(async () => {
    await app.close();
  });
});
