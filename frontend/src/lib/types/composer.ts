import type { ElementKind, StudioMode } from './generation';
import type { Video } from './video';

export type GeneratePhase = 'uploading' | 'preparing' | 'generating' | 'ready';

export interface PendingTrim {
  file: File;
  meta: LocalVideoMeta;
  startSeconds?: number;
  lengthSeconds?: number | null;
}

export type TrimDragKind = 'move' | 'start' | 'end';

/**
 * Mock prompt assistant behind the "Inspire me" button.
 *
 * - Empty prompt  → `inspire`: a fresh idea for the current mode.
 * - Prompt typed  → `enhance`: keeps the idea, adds lighting/camera/quality detail.
 *
 * Shaped like the future `POST /api/prompts/inspire` endpoint so the real
 * LLM call can replace `requestPromptIdea` without touching the UI.
 */

export type InspireAction = 'inspire' | 'enhance';

export interface EnhanceDirection {
  id: string;
  label: string;
  cues: string[];
}

export interface InspireRequest {
  mode: StudioMode;
  prompt: string;
  source: Video | null;
  recent: string[];
  directionId?: string;
  scenarioPrompt?: string | null;
}

export interface InspireResponse {
  action: InspireAction;
  prompt: string;
}

/**
 * Generation models offered in the picker.
 * Mirror of backend/src/providers/generation-models.ts — keep ids and limits in sync.
 * The first one is the default.
 */
export interface ModelOption {
  id: string;
  label: string;
  logo: string;
  minSourceSeconds: number;
  maxSourceSeconds: number;
  maxReferenceImages: number;
  controls: { resolution: boolean; aspect: boolean; duration: boolean; seed: boolean };
}

export interface CostEstimate {
  seconds: number;
  factor: number;
  resolution: string | null;
  variations: number;
  credits: number;
  isUpperBound: boolean;
  breakdown: string;
}

/**
 * Settings grid: rows are references (products, characters…), columns are styles.
 * Each ticked cell is one variation, so the grid decides how many a run makes.
 */
export interface GridAxisItem {
  key: string;
  label: string;
}

/** Local (pre-upload) video helpers. Everything resolves null instead of throwing. */

export interface LocalVideoMeta {
  duration: number;
  width: number;
  height: number;
}

/**
 * Saved characters and products ("Model Anna", "Phone case"), reused across a campaign.
 * Kept in this browser only until accounts exist; each entry points at an image the
 * backend already stores, so reusing it needs no new upload.
 */
export interface SavedReference {
  id: string;
  referenceId: string;
  url: string;
  name: string;
  kind: ElementKind;
  savedAt: string;
}

export interface CreditsValue {
  total: number;
  used: number;
  remaining: number;
  usedPercent: number;
  spend: (amount: number) => void;
}
