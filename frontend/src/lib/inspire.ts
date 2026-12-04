import type { StudioMode, Video } from '@/lib/types';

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
  /** Style clauses the refiner weaves into the prompt for this direction. */
  cues: string[];
}

/** "Enhance in a direction" menu. `just` = generic polish with no style push. */
export const ENHANCE_DIRECTIONS: EnhanceDirection[] = [
  { id: 'just', label: 'Just enhance', cues: [] },
  { id: 'cinematic', label: 'Cinematic', cues: ['anamorphic widescreen look', 'teal-and-orange grade', 'shallow depth of field'] },
  { id: 'realistic', label: 'Realistic footage', cues: ['photorealistic, true-to-life textures', 'natural daylight', 'handheld documentary realism'] },
  { id: 'documentary', label: 'Documentary', cues: ['observational documentary style', 'natural available light', 'subtle handheld framing'] },
  { id: 'trailer', label: 'Epic trailer', cues: ['epic movie-trailer energy', 'dramatic volumetric light and haze', 'bold high-contrast grade'] },
  { id: 'music-video', label: 'Music video', cues: ['stylish music-video aesthetic', 'saturated colored gels', 'punchy rhythmic energy'] },
  { id: 'anime', label: 'Anime', cues: ['hand-drawn anime style', 'cel shading with clean ink lines', 'vivid painted backgrounds'] },
  { id: '3d', label: '3D Animation', cues: ['polished 3D animated look', 'soft global illumination', 'stylized materials'] },
  { id: 'stop-motion', label: 'Stop motion', cues: ['handcrafted stop-motion look', 'tactile clay and felt textures', 'charming frame-by-frame feel'] },
  { id: 'drone', label: 'Drone / Aerial', cues: ['sweeping aerial drone perspective', 'vast establishing scale', 'smooth gliding motion'] },
  { id: 'slow-motion', label: 'Slow motion', cues: ['high-frame-rate slow motion', 'crisp frozen detail', 'graceful extended movement'] },
  { id: 'time-lapse', label: 'Time-lapse', cues: ['time-lapse feel', 'streaking light trails', 'fast-moving clouds and shadows'] },
  { id: 'retro', label: 'Retro film', cues: ['vintage 16mm film look', 'warm grain and light leaks', 'faded retro palette'] },
  { id: 'noir', label: 'Noir', cues: ['film-noir black and white', 'hard venetian-blind shadows', 'smoky high-contrast mood'] },
  { id: 'cyberpunk', label: 'Cyberpunk', cues: ['neon cyberpunk atmosphere', 'rain-slick reflective streets', 'magenta and cyan glow'] },
];

export interface InspireRequest {
  mode: StudioMode;
  prompt: string;
  source: Video | null;
  /** Prompts already suggested this session — avoided to keep ideas fresh. */
  recent: string[];
  /** Enhance only: which direction to push the prompt. Defaults to "Just enhance". */
  directionId?: string;
  /** Prompt prepared for this exact source (a demo clip); "Inspire me" returns it as is. */
  scenarioPrompt?: string | null;
}

export interface InspireResponse {
  action: InspireAction;
  prompt: string;
}

const MOTION_STYLES = [
  'a hand-drawn anime scene with bold colors and clean ink lines',
  'a claymation short with soft fingerprints and stop-motion charm',
  'a 1980s VHS commercial with warm grain and chromatic bleed',
  'a watercolor painting that bleeds gently between frames',
  'a sleek Apple-style product film on a seamless white set',
  'a neon cyberpunk alley soaked in rain and magenta signage',
  'a Wes Anderson–style symmetric pastel diorama',
  'a moody film-noir sequence in high-contrast black and white',
  'a dreamy 35mm summer memory with light leaks',
  'a low-poly video-game world with flat shading',
  'a Pixar-like 3D animated short with soft subsurface skin',
  'a vintage Super 8 home movie with gate weave',
];

const SWAP_SUBJECTS = [
  ['the car', 'a matte black electric sports car'],
  ['the sneakers', 'chunky white leather sneakers with red accents'],
  ['the jacket', 'an oversized metallic silver puffer jacket'],
  ['the coffee cup', 'a frosted glass bottle of sparkling lemonade'],
  ['the background', 'a sunlit Tokyo street at golden hour'],
  ['the background', 'a minimalist concrete gallery with skylights'],
  ['the handbag', 'a quilted lavender mini bag with a gold chain'],
  ['the dog', 'a fluffy orange Shiba Inu'],
  ['the sky', 'a dramatic pink-and-violet sunset with tall clouds'],
  ['the phone', 'a translucent concept phone with glowing edges'],
  ['the hat', 'a wide-brim straw hat with a black ribbon'],
  ['the table', 'a polished walnut table with soft reflections'],
] as const;

const LIGHTING = [
  'soft golden-hour light',
  'crisp studio softbox lighting',
  'dramatic rim light against a dark backdrop',
  'diffused overcast daylight',
  'warm practical lamps and gentle shadows',
  'cool blue-hour ambience with neon accents',
];

const CAMERA = [
  'keep the original camera move and timing',
  'preserve every motion beat of the source clip',
  'match the original framing and pacing exactly',
  'keep the subject’s movement and the camera path untouched',
];

const FINISH = [
  'cinematic color grade, shallow depth of field',
  'clean edges, consistent identity across every frame',
  'rich textures, natural motion blur',
  'high detail, no flicker between frames',
];

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function orientationHint(source: Video | null): string | null {
  if (!source?.width || !source.height) return null;
  if (source.height > source.width * 1.2) return 'framed for a vertical social feed';
  if (source.width > source.height * 1.6) return 'with a widescreen cinematic feel';
  return null;
}

function newIdea(mode: StudioMode, source: Video | null): string {
  const hint = orientationHint(source);
  const parts =
    mode === 'motion'
      ? [`Restyle this clip as ${pick(MOTION_STYLES)}`, pick(LIGHTING), pick(CAMERA)]
      : (() => {
          const [target, replacement] = pick(SWAP_SUBJECTS);
          return [
            `Replace ${target} with ${replacement}`,
            'leave everything else in the scene as it is',
            pick(CAMERA),
          ];
        })();
  if (hint) parts.splice(1, 0, hint);
  return `${parts.join(', ')}.`;
}

function enhance(prompt: string, source: Video | null, directionId = 'just'): string {
  const base = prompt.trim().replace(/[.!\s]+$/, '');
  const lower = base.toLowerCase();
  const direction = ENHANCE_DIRECTIONS.find((item) => item.id === directionId);
  // Style cues first; skip any the prompt already contains (re-enhancing stays clean).
  const extras: string[] = (direction?.cues ?? []).filter(
    (cue) => !lower.includes(cue.toLowerCase()),
  );
  const styled = extras.length > 0;

  if (!styled && !/(light|lit|sun|neon|shadow|glow)/.test(lower)) extras.push(pick(LIGHTING));
  if (!/(camera|motion|movement|timing|framing)/.test(lower)) extras.push(pick(CAMERA));
  const hint = orientationHint(source);
  if (hint && !lower.includes('vertical') && !lower.includes('widescreen')) extras.push(hint);
  if (!FINISH.some((finish) => lower.includes(finish))) extras.push(pick(FINISH));

  return extras.length ? `${base}, ${extras.join(', ')}.` : `${base}.`;
}

/** Mock of the future AI endpoint: thinks for ~0.6–1s, then answers. */
export async function requestPromptIdea(
  request: InspireRequest,
  signal?: AbortSignal,
): Promise<InspireResponse> {
  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, 600 + Math.random() * 400);
    signal?.addEventListener('abort', () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

  if (request.prompt.trim()) {
    return {
      action: 'enhance',
      prompt: enhance(request.prompt, request.source, request.directionId),
    };
  }

  if (request.scenarioPrompt) {
    return { action: 'inspire', prompt: request.scenarioPrompt };
  }

  let idea = newIdea(request.mode, request.source);
  for (let tries = 0; tries < 8 && request.recent.includes(idea); tries += 1) {
    idea = newIdea(request.mode, request.source);
  }
  return { action: 'inspire', prompt: idea };
}
