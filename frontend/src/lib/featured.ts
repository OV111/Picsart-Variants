import type { StudioMode } from '@/lib/types';

/** A finished example shown in Explore; Recreate loads its mode, model and prompt. */
export interface FeaturedCase {
  id: string;
  title: string;
  mode: StudioMode;
  /** Filter chip it appears under in Explore. */
  category: string;
  /** ISO date the case was added; "Latest" sorts by it. */
  addedAt: string;
  /** Model id from MODELS, shown on the card. */
  model: string;
  prompt: string;
  /** Short muted preview of the result, served from public/featured. */
  videoUrl: string;
  posterUrl: string;
  /** The card's width / height. Mixed shapes make the masonry; the clip is cropped to fill it. */
  aspect: string;
}

/** Listed in Trending order: we curate it until real usage counts exist. */
export const featuredCases: FeaturedCase[] = [
  // Columns fill top to bottom; these shapes keep the three columns about the same height.
  {
    id: 'motion-cat-dance',
    title: 'Dance moves → orange cat',
    mode: 'motion',
    category: 'Animals',
    addedAt: '2026-12-05',
    model: 'seedance-2.5',
    prompt: 'Make an orange tabby cat stand in the kitchen and dance with the same moves and timing.',
    videoUrl: '/featured/motion-cat-dance.mp4',
    posterUrl: '/featured/motion-cat-dance.jpg',
    aspect: '4 / 5',
  },
  {
    id: 'swap-car',
    title: 'Silver hatchback → red Ferrari',
    mode: 'object',
    category: 'Cars',
    addedAt: '2026-12-01',
    model: 'kling-o1-edit',
    prompt: 'Replace the silver hatchback with a red Ferrari sports car.',
    videoUrl: '/featured/swap-car-ferrari.mp4',
    posterUrl: '/featured/swap-car-ferrari.jpg',
    aspect: '16 / 9',
  },
  {
    id: 'motion-cat-fight',
    title: 'Bar fight → ragdoll cat hero',
    mode: 'motion',
    category: 'Animals',
    addedAt: '2026-12-05',
    model: 'seedance-2.5',
    prompt: 'Turn the fighter into a fluffy ragdoll cat, same kicks, flips and camera moves in the neon bar.',
    videoUrl: '/featured/motion-cat-fight.mp4',
    posterUrl: '/featured/motion-cat-fight.jpg',
    aspect: '16 / 9',
  },
  {
    id: 'swap-pink-suit',
    title: 'Outfit → dusty pink suit',
    mode: 'object',
    category: 'Fashion',
    addedAt: '2026-12-05',
    model: 'nano-banana',
    prompt: 'Dress her in a dusty pink suit with a black top and a canvas tote bag.',
    videoUrl: '/featured/swap-pink-suit.mp4',
    posterUrl: '/featured/swap-pink-suit.jpg',
    aspect: '4 / 5',
  },
  {
    id: 'motion-shed',
    title: 'Backyard shed → private jet',
    mode: 'motion',
    category: 'Places',
    addedAt: '2026-12-03',
    model: 'seedance-2.5',
    prompt:
      'Move him from the backyard shed to a private jet on the airfield. Keep his movement, timing and camera exactly the same.',
    videoUrl: '/featured/motion-shed-jet.mp4',
    posterUrl: '/featured/motion-shed-jet.jpg',
    aspect: '16 / 9',
  },
  {
    id: 'swap-suede-boots',
    title: 'Back-seat boots → tan suede boots',
    mode: 'object',
    category: 'Products',
    addedAt: '2026-12-05',
    model: 'seedance-2.5',
    prompt: 'Replace the shoes on the back seat with tan suede combat boots.',
    videoUrl: '/featured/swap-suede-boots.mp4',
    posterUrl: '/featured/swap-suede-boots.jpg',
    aspect: '4 / 5',
  },
  {
    id: 'swap-frog-boat',
    title: 'Rowing coxswain → cartoon frog',
    mode: 'object',
    category: 'Characters',
    addedAt: '2026-12-05',
    model: 'nano-banana',
    prompt: 'Replace the person at the front of the red boat with a cartoon frog in a knitted hat and scarf.',
    videoUrl: '/featured/swap-frog-boat.mp4',
    posterUrl: '/featured/swap-frog-boat.jpg',
    aspect: '16 / 9',
  },
  {
    id: 'swap-elevator-couple',
    title: 'Elevator chat → new couple',
    mode: 'object',
    category: 'People',
    addedAt: '2026-12-05',
    model: 'seedance-2.5',
    prompt: 'Replace the two people in the elevator with a young man in a denim jacket and a woman in a pink cardigan.',
    videoUrl: '/featured/swap-elevator-couple.mp4',
    posterUrl: '/featured/swap-elevator-couple.jpg',
    aspect: '16 / 9',
  },
  {
    id: 'swap-sequin-outfit',
    title: 'Outfit → sequin jacket and crystal gloves',
    mode: 'object',
    category: 'Fashion',
    addedAt: '2026-12-05',
    model: 'nano-banana',
    prompt: 'Dress him in a black sequin jacket and sparkling crystal gloves.',
    videoUrl: '/featured/swap-sequin-outfit.mp4',
    posterUrl: '/featured/swap-sequin-outfit.jpg',
    aspect: '16 / 9',
  },
  {
    id: 'swap-red-porsche',
    title: 'Parked car → red Porsche 911',
    mode: 'object',
    category: 'Cars',
    addedAt: '2026-12-05',
    model: 'seedance-2.5',
    prompt: 'Replace the parked car behind him with a red Porsche 911.',
    videoUrl: '/featured/swap-red-porsche.mp4',
    posterUrl: '/featured/swap-red-porsche.jpg',
    aspect: '16 / 9',
  },
  {
    id: 'motion-anime-styles',
    title: 'One character, many art styles',
    mode: 'motion',
    category: 'Characters',
    addedAt: '2026-12-05',
    model: 'nano-banana',
    prompt: 'Keep his walk and pose, and redraw each shot in a different anime and illustration style.',
    videoUrl: '/featured/motion-anime-styles.mp4',
    posterUrl: '/featured/motion-anime-styles.jpg',
    aspect: '4 / 5',
  },
  {
    id: 'motion-studio-dance',
    title: 'Studio duo dance',
    mode: 'motion',
    category: 'People',
    addedAt: '2026-12-05',
    model: 'nano-banana',
    prompt: 'Two performers dancing in front of an orange studio wall under a hanging microphone, same moves and timing.',
    videoUrl: '/featured/motion-studio-dance.mp4',
    posterUrl: '/featured/motion-studio-dance.jpg',
    aspect: '9 / 16',
  },
];
