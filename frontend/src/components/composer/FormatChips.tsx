import { Popover } from '@base-ui/react/popover';
import { useState } from 'react';
import { Sliders } from '@/components/icons';
import { aspectLabel } from '@/lib/format';
import type { ModelOption } from '@/lib/options';
import { type Video, videoGenerationSeconds } from '@/lib/types';
import { Chips, Field } from './SettingsPanel';
import { controlText, ghostHover } from './styles';

// Demo only: these choices change what the chip shows, never the generation request.
// The model still copies the clip's format (short side 720, its own framing).
const RESOLUTIONS = ['480p', '720p', '1080p', '4K'] as const;
const ASPECTS = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'Adaptive'] as const;
const DEFAULT_RESOLUTION = '720p';
const ADAPTIVE = 'Adaptive';

interface FormatChipsProps {
  model: ModelOption;
  source: Video | null;
}

/**
 * Resolution / aspect / length shown for models that copy the source format (Kling O1 Edit),
 * with a format picker for presenting the product. Models with real controls get them in
 * the settings popup instead.
 */
export function FormatChips({ model, source }: FormatChipsProps) {
  const { controls } = model;
  // Nothing to show until there's a clip to read the format from.
  if (!source) return null;
  if (controls.resolution && controls.aspect && controls.duration) return null;

  // Keyed by clip so a new upload starts from that clip's own format.
  return <FormatPicker key={source.id} model={model} source={source} />;
}

function FormatPicker({ model, source }: { model: ModelOption; source: Video }) {
  const sourceAspect = aspectLabel(source.width, source.height);
  const [resolution, setResolution] = useState<string>(DEFAULT_RESOLUTION);
  const [aspect, setAspect] = useState<string>(
    sourceAspect && (ASPECTS as readonly string[]).includes(sourceAspect) ? sourceAspect : ADAPTIVE,
  );

  const sourceSeconds = videoGenerationSeconds(source);
  const seconds = sourceSeconds
    ? `${Math.min(Math.ceil(sourceSeconds), model.maxSourceSeconds)}s`
    : null;
  const values = [
    resolution,
    aspect === ADAPTIVE ? (sourceAspect ?? ADAPTIVE) : aspect,
    seconds,
  ].filter((value): value is string => Boolean(value));

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`Output format: ${values.join(', ')}`}
        className={`flex h-12 shrink-0 items-center gap-2 rounded-control border border-white/10 px-3 ${controlText} text-inspire ${ghostHover}`}
      >
        <Sliders className="size-3.5 shrink-0" />
        {values.map((value, index) => (
          <span key={index} className="flex items-center gap-2 whitespace-nowrap tabular-nums">
            {index > 0 && <span className="h-3 w-px bg-border" aria-hidden />}
            {value}
          </span>
        ))}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={10} className="z-50">
          <Popover.Popup className="w-[min(18rem,calc(100vw-2rem))] origin-[var(--transform-origin)] rounded-card border border-border bg-card p-4 text-sm shadow-[0_16px_48px_rgba(0,0,0,0.6)] transition-[transform,opacity] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            <Popover.Title className="text-sm font-semibold">Output format</Popover.Title>
            <div className="mt-3 space-y-3">
              <Field label="Resolution">
                <Chips options={RESOLUTIONS} value={resolution} onChange={setResolution} />
              </Field>
              <Field label="Aspect ratio">
                <Chips options={ASPECTS} value={aspect} onChange={setAspect} />
              </Field>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
