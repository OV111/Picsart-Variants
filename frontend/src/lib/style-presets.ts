import {
  type AppIcon,
  BookOpen,
  Cactus,
  CassetteTape,
  CircleHalfTilt,
  Circuitry,
  Diamond,
  FilmSlate,
  FilmReel,
  Fish,
  GameController,
  Ghost,
  HandGrabbing,
  Lightning,
  Package,
  PaintBrush,
  PaintBrushBroad,
  PaperPlane,
  Pencil,
  Planet,
  Rocket,
  Scissors,
  Smiley,
  Snowflake,
  StarFour,
  SunHorizon,
  Television,
  Yarn,
} from '@/components/icons';

export type StyleMood = 'twists' | 'cozy' | 'epic' | 'funny' | 'premium' | 'retro' | 'artsy';

export const STYLE_MOODS: { value: StyleMood; label: string }[] = [
  { value: 'twists', label: 'Twists' },
  { value: 'cozy', label: 'Cozy' },
  { value: 'epic', label: 'Epic' },
  { value: 'funny', label: 'Funny' },
  { value: 'premium', label: 'Premium' },
  { value: 'retro', label: 'Retro' },
  { value: 'artsy', label: 'Artsy' },
];

export interface StylePreset {
  id: string;
  name: string;
  /** One line shown under the name in the picker. */
  tagline: string;
  /**
   * The look in words. Only the id is sent: the model's wording lives in the backend's
   * generation/styles.ts, so keep the two in step.
   */
  look: string;
  moods: StyleMood[];
  icon: AppIcon;
  /** Tile art until real preview frames exist. */
  swatch: string;
  /** The swatch is pale: the icon needs dark glass to stay visible. */
  light?: boolean;
  isNew?: boolean;
  /**
   * Changes what happens in the scene (era, day/night…) rather than how it is drawn.
   * The backend sends its own full instruction, so intensity doesn't apply.
   */
  twist?: boolean;
}

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: 'opposite',
    name: 'Opposite',
    tagline: 'Day ↔ night, summer ↔ winter',
    look: 'the conditions of the scene flipped to their opposites',
    moods: ['twists'],
    icon: CircleHalfTilt,
    swatch: 'linear-gradient(135deg, #fde68a 0%, #fb923c 49%, #1e1b4b 51%, #020617 100%)',
    isNew: true,
    twist: true,
  },
  {
    id: 'era-1920s',
    name: '1920s',
    tagline: 'Silent film, period dress',
    look: 'the scene as if filmed in the 1920s, black and white silent film',
    moods: ['twists', 'retro'],
    icon: FilmReel,
    swatch: 'linear-gradient(150deg, #f5f5f4 0%, #a8a29e 50%, #292524 100%)',
    twist: true,
  },
  {
    id: 'era-1980s',
    name: '1980s',
    tagline: 'Big hair, warm film color',
    look: 'the scene as if filmed in the 1980s, period fashion and cars',
    moods: ['twists', 'retro'],
    icon: CassetteTape,
    swatch: 'linear-gradient(150deg, #fde047 0%, #f472b6 50%, #7c3aed 100%)',
    twist: true,
  },
  {
    id: 'era-2080',
    name: '2080',
    tagline: 'Same scene, sixty years on',
    look: 'the scene in the year 2080, futuristic clothing and architecture',
    moods: ['twists', 'epic'],
    icon: Planet,
    swatch: 'linear-gradient(150deg, #e0f2fe 0%, #38bdf8 45%, #0f172a 100%)',
    twist: true,
  },
  {
    id: 'snow-globe',
    name: 'Snow Globe',
    tagline: 'Glass dome, drifting snow',
    look: 'inside a glass snow globe, soft falling snow, miniature tilt-shift, warm fairy lights',
    moods: ['cozy'],
    icon: Snowflake,
    swatch: 'linear-gradient(160deg, #dbeafe 0%, #7dd3fc 45%, #1e3a8a 100%)',
    isNew: true,
  },
  {
    id: 'clay',
    name: 'Clay Stop-Motion',
    tagline: 'Plasticine, fingerprints, choppy frames',
    look: 'claymation, plasticine textures with fingerprints, handmade sets, 12fps stop-motion feel',
    moods: ['funny', 'cozy'],
    icon: HandGrabbing,
    swatch: 'linear-gradient(150deg, #fdba74 0%, #ea580c 55%, #7c2d12 100%)',
  },
  {
    id: 'anime',
    name: 'Anime Cel',
    tagline: 'Flat colors, ink lines',
    look: '2D anime cel shading, clean ink outlines, painted backgrounds, dramatic sky',
    moods: ['epic', 'funny'],
    icon: StarFour,
    swatch: 'linear-gradient(150deg, #f9a8d4 0%, #a78bfa 50%, #1e40af 100%)',
  },
  {
    id: 'knitted',
    name: 'Knitted World',
    tagline: 'Wool, yarn hair, cozy',
    look: 'everything knitted from wool, visible stitches, yarn hair, soft felt props',
    moods: ['cozy', 'funny'],
    icon: Yarn,
    swatch: 'linear-gradient(150deg, #fecaca 0%, #dc2626 55%, #7f1d1d 100%)',
  },
  {
    id: 'vinyl',
    name: 'Vinyl Toy',
    tagline: 'Glossy collectible figure',
    look: 'glossy vinyl collectible toy, soft 3D shapes, studio turntable lighting',
    moods: ['funny', 'premium'],
    icon: Smiley,
    swatch: 'linear-gradient(150deg, #fde68a 0%, #34d399 55%, #0f766e 100%)',
    isNew: true,
  },
  {
    id: 'comic',
    name: 'Comic Ink',
    tagline: 'Halftone dots, bold outlines',
    look: 'comic book panel, halftone dots, heavy ink outlines, punchy primary colors',
    moods: ['funny', 'epic'],
    icon: Lightning,
    swatch:
      'radial-gradient(circle at 30% 30%, rgba(0,0,0,0.25) 1.5px, transparent 2px) 0 0 / 8px 8px, linear-gradient(150deg, #fde047 0%, #ef4444 100%)',
  },
  {
    id: 'noir',
    name: 'Film Noir',
    tagline: 'Black & white, hard shadows',
    look: 'black and white film noir, hard venetian-blind shadows, rain, high contrast',
    moods: ['epic', 'retro'],
    icon: FilmSlate,
    swatch: 'linear-gradient(150deg, #e5e5e5 0%, #525252 50%, #0a0a0a 100%)',
  },
  {
    id: 'golden-hour',
    name: 'Golden Hour',
    tagline: 'Warm backlight, lens flare',
    look: 'golden hour sunlight, warm backlight, soft lens flare, dreamy haze',
    moods: ['cozy', 'epic'],
    icon: SunHorizon,
    swatch: 'linear-gradient(170deg, #fde68a 0%, #fb923c 45%, #be185d 100%)',
  },
  {
    id: 'vhs',
    name: 'Retro VHS',
    tagline: '90s camcorder, scanlines',
    look: '1990s VHS camcorder footage, scanlines, color bleed, timestamp overlay',
    moods: ['retro', 'funny'],
    icon: Television,
    swatch:
      'repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0 2px, transparent 2px 4px), linear-gradient(150deg, #22d3ee 0%, #a855f7 50%, #db2777 100%)',
  },
  {
    id: 'studio',
    name: 'Studio Product',
    tagline: 'Clean sweep, soft box light',
    look: 'clean white studio sweep, soft box lighting, premium product commercial',
    moods: ['premium'],
    icon: Package,
    swatch: 'linear-gradient(160deg, #ffffff 0%, #e5e7eb 55%, #9ca3af 100%)',
    light: true,
  },
  {
    id: 'luxury',
    name: 'Luxury Ad',
    tagline: 'Dark marble, gold accents',
    look: 'luxury commercial, dark marble, gold accents, slow moody camera, rich contrast',
    moods: ['premium', 'epic'],
    icon: Diamond,
    swatch: 'linear-gradient(150deg, #fcd34d 0%, #78350f 40%, #0c0a09 100%)',
  },
  {
    id: 'neon-cyberpunk',
    name: 'Neon Cyberpunk',
    tagline: 'Rainy neon city at night',
    look: 'cyberpunk night city, neon signs in magenta and cyan, wet reflective streets, haze',
    moods: ['epic'],
    icon: Circuitry,
    swatch: 'linear-gradient(150deg, #22d3ee 0%, #7c3aed 50%, #db2777 100%)',
    isNew: true,
  },
  {
    id: 'pixel-art',
    name: 'Pixel Art',
    tagline: '8-bit sprites, chunky pixels',
    look: '16-bit pixel art, chunky pixels, limited retro game palette, side-scroller look',
    moods: ['retro', 'funny'],
    icon: GameController,
    swatch:
      'linear-gradient(90deg, rgba(0,0,0,0.16) 1px, transparent 1px) 0 0 / 10px 10px, linear-gradient(0deg, rgba(0,0,0,0.16) 1px, transparent 1px) 0 0 / 10px 10px, linear-gradient(150deg, #4ade80 0%, #2563eb 100%)',
    isNew: true,
  },
  {
    id: 'watercolor',
    name: 'Watercolor',
    tagline: 'Soft washes, paper texture',
    look: 'watercolor painting, soft bleeding washes, visible paper grain, loose pencil lines',
    moods: ['artsy', 'cozy'],
    icon: PaintBrush,
    swatch: 'linear-gradient(150deg, #fbcfe8 0%, #a5b4fc 50%, #5eead4 100%)',
  },
  {
    id: 'oil-painting',
    name: 'Oil Painting',
    tagline: 'Thick brushstrokes, gallery light',
    look: 'classical oil painting, thick impasto brushstrokes, rich pigments, museum lighting',
    moods: ['artsy', 'premium'],
    icon: PaintBrushBroad,
    swatch: 'linear-gradient(150deg, #fde68a 0%, #b45309 45%, #1e3a8a 100%)',
  },
  {
    id: 'pencil-sketch',
    name: 'Pencil Sketch',
    tagline: 'Graphite lines on paper',
    look: 'hand-drawn graphite pencil sketch, cross-hatching, off-white paper, animated line boil',
    moods: ['artsy', 'retro'],
    icon: Pencil,
    swatch:
      'repeating-linear-gradient(135deg, rgba(0,0,0,0.07) 0 1px, transparent 1px 6px), linear-gradient(160deg, #fafaf9 0%, #d6d3d1 100%)',
    light: true,
  },
  {
    id: 'paper-cutout',
    name: 'Paper Cutout',
    tagline: 'Layered craft paper',
    look: 'layered paper cutout animation, craft paper textures, soft drop shadows between layers',
    moods: ['artsy', 'funny'],
    icon: Scissors,
    swatch: 'linear-gradient(150deg, #fca5a5 0%, #fdba74 35%, #86efac 70%, #60a5fa 100%)',
  },
  {
    id: 'origami',
    name: 'Origami',
    tagline: 'Folded paper world',
    look: 'everything folded from origami paper, crisp creases, pastel paper, soft daylight',
    moods: ['artsy', 'cozy'],
    icon: PaperPlane,
    swatch: 'linear-gradient(135deg, #e0f2fe 0%, #e0f2fe 50%, #bae6fd 50%, #c4b5fd 100%)',
    light: true,
  },
  {
    id: 'storybook',
    name: 'Storybook',
    tagline: 'Pastel, symmetrical, whimsical',
    look: "children's storybook illustration, pastel palette, symmetrical framing, whimsical details",
    moods: ['cozy', 'artsy'],
    icon: BookOpen,
    swatch: 'linear-gradient(150deg, #fef3c7 0%, #fbcfe8 50%, #c4b5fd 100%)',
    light: true,
  },
  {
    id: 'wild-west',
    name: 'Wild West',
    tagline: 'Dusty sepia frontier',
    look: 'wild west film, dusty sepia tones, harsh sun, wooden saloon town, film grain',
    moods: ['epic', 'retro'],
    icon: Cactus,
    swatch: 'linear-gradient(160deg, #fde68a 0%, #d97706 50%, #451a03 100%)',
  },
  {
    id: 'underwater',
    name: 'Underwater',
    tagline: 'Caustics, bubbles, deep blue',
    look: 'underwater scene, light caustics rippling, floating bubbles, deep teal water',
    moods: ['epic', 'cozy'],
    icon: Fish,
    swatch: 'linear-gradient(180deg, #67e8f9 0%, #0e7490 50%, #082f49 100%)',
  },
  {
    id: 'space-odyssey',
    name: 'Space Odyssey',
    tagline: 'Zero gravity among the stars',
    look: 'outer space, zero gravity, distant nebula and stars, spacecraft interior lighting',
    moods: ['epic'],
    icon: Rocket,
    swatch:
      'radial-gradient(circle, rgba(255,255,255,0.7) 1px, transparent 1.5px) 0 0 / 14px 14px, linear-gradient(160deg, #6d28d9 0%, #1e1b4b 55%, #020617 100%)',
  },
  {
    id: 'spooky',
    name: 'Spooky',
    tagline: 'Fog, pumpkins, moonlight',
    look: 'spooky halloween night, rolling fog, carved pumpkins, eerie green moonlight',
    moods: ['funny', 'epic'],
    icon: Ghost,
    swatch: 'linear-gradient(150deg, #a3e635 0%, #6b21a8 55%, #0f0a1f 100%)',
  },
];

export type StyleIntensity = 'touch' | 'strong' | 'full';

export const STYLE_INTENSITIES: { value: StyleIntensity; label: string; hint: string }[] = [
  { value: 'touch', label: 'Touch', hint: 'A hint of the style, still realistic' },
  { value: 'strong', label: 'Strong', hint: 'Clearly styled, scene still recognisable' },
  { value: 'full', label: 'Full', hint: 'The whole world becomes the style' },
];

/** Style Tour: one style per variation, so it can't exceed the variation cap. */
export const MAX_TOUR_STYLES = 4;

/** Time machine: the same scene in each era, one variation per stop. Today is the source itself. */
export const TIME_MACHINE_IDS = ['era-1920s', 'era-1980s', 'era-2080'];

export function getStylePreset(id: string): StylePreset | undefined {
  return STYLE_PRESETS.find((preset) => preset.id === id);
}
