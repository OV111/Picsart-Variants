import type { StudioMode } from '@/lib/types';

export interface Template {
  id: string;
  title: string;
  description: string;
  prompt: string;
  mode: StudioMode;
  gradient: string;
}

export const templates: Template[] = [
  {
    id: 'product-promo',
    title: 'Promo for your product',
    description: 'Turn a product shot into a polished ad.',
    prompt:
      'Turn this product into a polished promo with soft studio lighting and a slow push-in.',
    mode: 'motion',
    gradient: 'from-fuchsia-500 to-violet-600',
  },
  {
    id: 'cinematic-reveal',
    title: 'Cinematic product reveal',
    description: 'Dramatic light and a shallow depth of field.',
    prompt:
      'Give this clip a cinematic product reveal with dramatic rim light and shallow depth of field.',
    mode: 'motion',
    gradient: 'from-amber-400 to-rose-500',
  },
  {
    id: 'swap-car',
    title: 'Swap the car',
    description: 'Replace the vehicle, keep the motion.',
    prompt:
      'Replace the car with a matte black sports car while keeping the camera move and timing.',
    mode: 'object',
    gradient: 'from-sky-400 to-indigo-600',
  },
  {
    id: 'anime',
    title: 'Turn it into anime',
    description: 'Restyle the whole scene.',
    prompt:
      'Restyle this footage as a hand-drawn anime scene with bold colors and clean lines.',
    mode: 'motion',
    gradient: 'from-emerald-400 to-teal-600',
  },
  {
    id: 'new-background',
    title: 'New background',
    description: 'Drop the subject into a new place.',
    prompt:
      'Replace the background with a sunlit Tokyo street at dusk, keeping the subject and motion untouched.',
    mode: 'object',
    gradient: 'from-orange-400 to-pink-600',
  },
  {
    id: 'golden-hour',
    title: 'Golden hour relight',
    description: 'Warm, low sun on every frame.',
    prompt:
      'Relight the whole clip as golden hour: warm low sun, long soft shadows and a gentle lens glow.',
    mode: 'motion',
    gradient: 'from-yellow-300 to-orange-600',
  },
];
