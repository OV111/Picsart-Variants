import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { z } from 'zod';

// Names only, no folders: a manifest must not be able to point outside the demo folder.
const demoFileNameSchema = z
  .string()
  .regex(/^[\w.-]+\.(mp4|mov|webm)$/i, 'must be a video file name in videos/');

const manifestSchema = z.object({
  scenarios: z.array(
    z.object({
      id: z.string().regex(/^[\w-]+$/, 'must be letters, digits, - or _'),
      // For the presenter: which feature the clip shows and the prompt to type.
      feature: z.string().optional(),
      prompt: z.string().optional(),
      source: demoFileNameSchema,
      // Other names the same clip may be uploaded under, e.g. the file as it was downloaded.
      // Only ever compared with upload names, never opened, so any name is allowed.
      aliases: z.array(z.string().min(1)).default([]),
      results: z.array(demoFileNameSchema).min(1),
    }),
  ),
});

export interface DemoResult {
  /** Stable storage key, so re-uploading a result overwrites instead of duplicating. */
  key: string;
  filePath: string;
}

/** What the presenter's UI may know about a scenario: no file paths. */
export interface DemoScenarioView {
  id: string;
  feature: string | null;
  prompt: string | null;
  source: string;
  aliases: string[];
  /** How many prepared results exist; more variations than this would repeat clips. */
  resultCount: number;
}

interface DemoScenario extends Omit<DemoScenarioView, 'resultCount'> {
  results: DemoResult[];
}

/**
 * Prepared before/after clips for presenting the product without a real model.
 * Uploading a scenario's source clip makes the mock return that scenario's results.
 */
export class DemoLibrary {
  private constructor(private readonly bySource: Map<string, DemoScenario>) {}

  static empty(): DemoLibrary {
    return new DemoLibrary(new Map());
  }

  /**
   * A missing folder means "no demo prepared" and is fine. A broken manifest or a missing
   * clip throws, so it shows up at boot instead of in front of an audience.
   */
  static load(directory: string): DemoLibrary {
    const manifestPath = path.join(directory, 'scenarios.json');
    if (!existsSync(manifestPath)) return DemoLibrary.empty();

    const parsed = manifestSchema.safeParse(
      JSON.parse(readFileSync(manifestPath, 'utf8')),
    );
    if (!parsed.success) {
      throw new Error(
        `Invalid demo manifest ${manifestPath}:
${z.prettifyError(parsed.error)}`,
      );
    }

    const videosDirectory = path.join(directory, 'videos');
    const requireFile = (scenarioId: string, name: string): string => {
      const filePath = path.join(videosDirectory, name);
      if (!existsSync(filePath)) {
        throw new Error(`Demo scenario "${scenarioId}" is missing ${filePath}`);
      }
      return filePath;
    };
    const bySource = new Map<string, DemoScenario>();

    for (const scenario of parsed.data.scenarios) {
      // The presenter uploads this file, so a manifest without it is not ready to demo.
      requireFile(scenario.id, scenario.source);

      const entry: DemoScenario = {
        id: scenario.id,
        feature: scenario.feature ?? null,
        prompt: scenario.prompt ?? null,
        source: scenario.source,
        aliases: scenario.aliases,
        results: scenario.results.map((result) => ({
          key: `demo/${scenario.id}/${path.parse(result).name}`,
          filePath: requireFile(scenario.id, result),
        })),
      };

      for (const name of [scenario.source, ...scenario.aliases]) {
        const key = name.toLowerCase();
        if (bySource.has(key)) {
          throw new Error(`Demo file name ${name} is used more than once`);
        }
        bySource.set(key, entry);
      }
    }

    return new DemoLibrary(bySource);
  }

  get size(): number {
    return new Set(this.bySource.values()).size;
  }

  scenarios(): DemoScenarioView[] {
    return [...new Set(this.bySource.values())].map(
      ({ id, feature, prompt, source, aliases, results }) => ({
        id,
        feature,
        prompt,
        source,
        aliases,
        resultCount: results.length,
      }),
    );
  }

  /** Results for an uploaded file, matched on its name; null when it is not a demo clip. */
  resultsFor(sourceFilename: string): DemoResult[] | null {
    return (
      this.bySource.get(path.basename(sourceFilename).toLowerCase())?.results ??
      null
    );
  }
}
