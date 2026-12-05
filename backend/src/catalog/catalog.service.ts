import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from '../config/env.schema.js';
import {
  STYLE_INTENSITIES,
  STYLE_NAMES,
  type StyleId,
  type StyleIntensity,
} from '../generation/styles.js';
import {
  GENERATION_MODELS,
  type GenerationModel,
  type GenerationModelId,
} from '../providers/generation-models.js';

export interface CatalogView {
  /** `mock` replays prepared clips: the UI must label its results as demo output. */
  provider: Env['GENERATION_PROVIDER'];
  models: (Omit<GenerationModel, 'endpointId'> & { id: GenerationModelId })[];
  styles: { id: StyleId; name: string }[];
  intensities: readonly StyleIntensity[];
}

/** Everything the composer needs before the user picks anything, in one response. */
@Injectable()
export class CatalogService {
  private readonly provider: Env['GENERATION_PROVIDER'];

  constructor(config: ConfigService<Env, true>) {
    this.provider = config.get('GENERATION_PROVIDER', { infer: true });
  }

  getCatalog(): CatalogView {
    return {
      provider: this.provider,
      // The provider endpoint is an internal detail.
      models: Object.entries(GENERATION_MODELS).map(
        ([id, { endpointId: _endpointId, ...model }]) => ({
          id: id as GenerationModelId,
          ...model,
        }),
      ),
      // Names only: the prompt wording stays on the server.
      styles: Object.entries(STYLE_NAMES).map(([id, name]) => ({
        id: id as StyleId,
        name,
      })),
      intensities: STYLE_INTENSITIES,
    };
  }
}
