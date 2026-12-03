import { Lock } from '@/components/icons';
import { aspectLabel, resolutionLabel } from '@/lib/format';
import type { ModelOption } from '@/lib/options';
import { type Video, videoGenerationSeconds } from '@/lib/types';
import { cn } from 'cn';

interface FormatChipsProps {
  model: ModelOption;
  source: Video | null;
}

/**
 * Read-only resolution / aspect / length for models that copy the source format
 * (Kling O1 Edit). Shows what the output will actually be, taken from the clip.
 * Models with real controls get them in the settings popup instead.
 */
export function FormatChips({ model, source }: FormatChipsProps) {
  const { controls } = model;
  // Nothing to show until there's a clip to read the format from.
  if (!source) return null;
  if (controls.resolution && controls.aspect && controls.duration) return null;

  const sourceSeconds = source ? videoGenerationSeconds(source) : null;
  const seconds = sourceSeconds
    ? `${Math.min(Math.ceil(sourceSeconds), model.maxSourceSeconds)}s`
    : null;
  // The model receives the processed copy (short side 720) once it exists.
  const resolution = source.processedUrl
    ? '720p'
    : resolutionLabel(source.width, source.height);
  const values = [
    !controls.resolution ? resolution : null,
    !controls.aspect ? aspectLabel(source.width, source.height) : null,
    !controls.duration ? seconds : null,
  ].filter((value): value is string => Boolean(value));
  if (values.length === 0) return null;

  const explanation = `Output format, taken from your clip: ${model.label} keeps its resolution, framing and length.`;

  return (
    <div
      title={explanation}
      aria-label={`Output format: ${values.join(', ')}. ${explanation}`}
      className={cn(
        'hidden h-10 items-center gap-2 rounded-control px-2.5 text-sm font-semibold text-inspire sm:flex',
      )}
    >
      <Lock className="size-3.5 shrink-0" />
      {values.map((value, index) => (
        <span key={index} className="flex items-center gap-2 whitespace-nowrap">
          {index > 0 && <span className="h-3 w-px bg-border" aria-hidden />}
          {value}
        </span>
      ))}
    </div>
  );
}
