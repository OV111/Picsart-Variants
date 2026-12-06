import { request } from './client';
import type { DemoScenario } from '@/lib/types';

let scenarios: Promise<DemoScenario[]> | null = null;

export const demoScenarioFor = async (originalFilename: string): Promise<DemoScenario | null> => {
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
};
