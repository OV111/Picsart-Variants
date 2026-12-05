import type { ConfigService } from '@nestjs/config';

import { describe, expect, it } from 'vitest';

import { STYLE_IDS } from '../generation/styles.js';
import { CatalogService } from './catalog.service.js';

const catalogFor = (provider: string) =>
  new CatalogService({
    get: () => provider,
  } as unknown as ConfigService<never, true>).getCatalog();

describe('CatalogService', () => {
  it('lists every style the API accepts, by id and name', () => {
    const { styles } = catalogFor('mock');

    expect(styles.map((style) => style.id)).toEqual(STYLE_IDS);
    expect(styles).toContainEqual({ id: 'era-1920s', name: '1920s' });
  });

  it('describes each model without exposing its provider endpoint', () => {
    const [kling] = catalogFor('fal').models;

    expect(kling).toMatchObject({
      id: 'kling-o1-edit',
      label: 'Kling O1 Edit',
      maxReferenceImages: 4,
      controls: { audio: true, seed: false },
    });
    expect(kling).not.toHaveProperty('endpointId');
  });

  it('tells the UI which provider runs, so mock results can be labelled', () => {
    expect(catalogFor('mock').provider).toBe('mock');
    expect(catalogFor('fal').provider).toBe('fal');
  });
});
