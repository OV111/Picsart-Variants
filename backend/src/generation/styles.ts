/**
 * Preset styles a variation can ask for. Clients send only the id; the words the model
 * sees live here, so a request can never smuggle its own instructions in as a "style".
 * The frontend gets ids and names from GET /api/catalog and keeps only the artwork per id.
 */
export const STYLE_LOOKS = {
  realistic:
    'photorealistic live-action footage, natural light, true-to-life textures and colors',
  cinematic:
    'cinematic film look, anamorphic widescreen feel, shallow depth of field, rich color grade',
  '3d-animation':
    'polished 3D animated feature film, soft global illumination, stylized characters',
  cartoon:
    'bright 2D cartoon, bold clean outlines, flat saturated colors, playful squash and stretch',
  'snow-globe':
    'inside a glass snow globe, soft falling snow, miniature tilt-shift, warm fairy lights',
  clay: 'claymation, plasticine textures with fingerprints, handmade sets, 12fps stop-motion feel',
  anime:
    '2D anime cel shading, clean ink outlines, painted backgrounds, dramatic sky',
  knitted:
    'everything knitted from wool, visible stitches, yarn hair, soft felt props',
  vinyl:
    'glossy vinyl collectible toy, soft 3D shapes, studio turntable lighting',
  comic:
    'comic book panel, halftone dots, heavy ink outlines, punchy primary colors',
  noir: 'black and white film noir, hard venetian-blind shadows, rain, high contrast',
  'golden-hour':
    'golden hour sunlight, warm backlight, soft lens flare, dreamy haze',
  vhs: '1990s VHS camcorder footage, scanlines, color bleed, timestamp overlay',
  studio:
    'clean white studio sweep, soft box lighting, premium product commercial',
  luxury:
    'luxury commercial, dark marble, gold accents, slow moody camera, rich contrast',
  'neon-cyberpunk':
    'cyberpunk night city, neon signs in magenta and cyan, wet reflective streets, haze',
  'pixel-art':
    '16-bit pixel art, chunky pixels, limited retro game palette, side-scroller look',
  watercolor:
    'watercolor painting, soft bleeding washes, visible paper grain, loose pencil lines',
  'oil-painting':
    'classical oil painting, thick impasto brushstrokes, rich pigments, museum lighting',
  'pencil-sketch':
    'hand-drawn graphite pencil sketch, cross-hatching, off-white paper, animated line boil',
  'paper-cutout':
    'layered paper cutout animation, craft paper textures, soft drop shadows between layers',
  origami:
    'everything folded from origami paper, crisp creases, pastel paper, soft daylight',
  storybook:
    "children's storybook illustration, pastel palette, symmetrical framing, whimsical details",
  'wild-west':
    'wild west film, dusty sepia tones, harsh sun, wooden saloon town, film grain',
  underwater:
    'underwater scene, light caustics rippling, floating bubbles, deep teal water',
  'space-odyssey':
    'outer space, zero gravity, distant nebula and stars, spacecraft interior lighting',
  spooky:
    'spooky halloween night, rolling fog, carved pumpkins, eerie green moonlight',
} as const;

/**
 * Twists change what happens in the scene rather than how it is drawn, so each one is a
 * full instruction and ignores intensity. "today" is not an era: the source already is.
 */
const KEEP_SCENE =
  'Keep the same place, people, camera and motion as in the original video.';

export const SCENE_TWISTS = {
  opposite: `Flip the conditions of the scene to their opposites: day becomes night and night becomes day, summer becomes winter and winter becomes summer, calm weather becomes stormy and stormy becomes calm, luxurious becomes run-down and run-down becomes luxurious. ${KEEP_SCENE}`,
  'era-1920s': `Show the scene as if filmed in the 1920s: period clothing, hairstyles, vehicles, architecture and props, black and white silent-film look with grain and a slight flicker. ${KEEP_SCENE}`,
  'era-1980s': `Show the scene as if filmed in the 1980s: period fashion, hairstyles, cars and technology, warm saturated film colors. ${KEEP_SCENE}`,
  'era-2080': `Show the scene in the year 2080: futuristic clothing, vehicles and architecture, holographic displays, clean bright sci-fi lighting. ${KEEP_SCENE}`,
} as const;

type LookId = keyof typeof STYLE_LOOKS;
type TwistId = keyof typeof SCENE_TWISTS;

export type StyleId = LookId | TwistId;

export const STYLE_IDS = [
  ...Object.keys(STYLE_LOOKS),
  ...Object.keys(SCENE_TWISTS),
] as [StyleId, ...StyleId[]];

/** Display names, served by GET /api/catalog. Typed so a new style cannot ship unnamed. */
export const STYLE_NAMES: Record<StyleId, string> = {
  realistic: 'Realistic',
  cinematic: 'Cinematic',
  '3d-animation': '3D Animation',
  cartoon: 'Cartoon',
  'snow-globe': 'Snow Globe',
  clay: 'Clay Stop-Motion',
  anime: 'Anime Cel',
  knitted: 'Knitted World',
  vinyl: 'Vinyl Toy',
  comic: 'Comic Ink',
  noir: 'Film Noir',
  'golden-hour': 'Golden Hour',
  vhs: 'Retro VHS',
  studio: 'Studio Product',
  luxury: 'Luxury Ad',
  'neon-cyberpunk': 'Neon Cyberpunk',
  'pixel-art': 'Pixel Art',
  watercolor: 'Watercolor',
  'oil-painting': 'Oil Painting',
  'pencil-sketch': 'Pencil Sketch',
  'paper-cutout': 'Paper Cutout',
  origami: 'Origami',
  storybook: 'Storybook',
  'wild-west': 'Wild West',
  underwater: 'Underwater',
  'space-odyssey': 'Space Odyssey',
  spooky: 'Spooky',
  opposite: 'Opposite',
  'era-1920s': '1920s',
  'era-1980s': '1980s',
  'era-2080': '2080',
};

export const STYLE_INTENSITIES = ['touch', 'strong', 'full'] as const;

export type StyleIntensity = (typeof STYLE_INTENSITIES)[number];

const PHRASING: Record<StyleIntensity, (look: string) => string> = {
  touch: (look) =>
    `Add a subtle hint of this style and keep the footage mostly realistic: ${look}.`,
  strong: (look) => `Restyle the video in this style: ${look}.`,
  full: (look) =>
    `Transform the entire scene completely into this style: ${look}.`,
};

/** The style as an instruction for the model, worded for how strongly it should apply. */
export function describeStyle(
  style: StyleId,
  intensity: StyleIntensity,
): string {
  return isTwist(style)
    ? SCENE_TWISTS[style]
    : PHRASING[intensity](STYLE_LOOKS[style]);
}

export function isStyleId(value: string): value is StyleId {
  return Object.hasOwn(STYLE_LOOKS, value) || isTwist(value);
}

function isTwist(value: string): value is TwistId {
  return Object.hasOwn(SCENE_TWISTS, value);
}
