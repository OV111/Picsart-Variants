import { request } from './client';

/** A prepared demo clip (GET /api/demo/scenarios); empty unless the backend runs the mock model. */
export interface DemoScenario {
  id: string;
  feature: string | null;
  prompt: string | null;
  /** File name of the source clip the presenter uploads. */
  source: string;
  /** Other names the same clip may be uploaded under. */
  aliases: string[];
  resultCount: number;
}

let scenarios: Promise<DemoScenario[]> | null = null;

/**
 * The demo scenario for this upload, matched on its file name. Never throws: without the
 * demo list the composer simply behaves as for any other video.
 */
export async function demoScenarioFor(originalFilename: string): Promise<DemoScenario | null> {
  // Fetched once per page load; the list only changes when the backend restarts.
  scenarios ??= request<{ scenarios: DemoScenario[] }>('/api/demo/scenarios')
    .then((body) => body.scenarios)
    .catch(() => {
      scenarios = null;
      return [];
    });

  const name = originalFilename.toLowerCase();
  return (
    (await scenarios).find((scenario) =>
      [scenario.source, ...scenario.aliases].some((known) => known.toLowerCase() === name),
    ) ?? null
  );
}
