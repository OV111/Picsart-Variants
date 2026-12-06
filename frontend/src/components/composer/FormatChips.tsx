import { Popover } from '@base-ui/react/popover';
import useScrollClosingPopover from '@/hooks/useCloseOnScroll';
import { useState, type Ref } from 'react';
import { Sliders } from '@/components/icons';
import { aspectLabel } from '@/lib/format';
import { ASPECT_RATIOS, DURATIONS, RESOLUTIONS } from '@/lib/options';
import { type ComposerSettings, type Video, videoGenerationSeconds, type ModelOption } from '@/lib/types';
import { Chips, Field } from './SettingsPanel';
import { controlText, ghostHover, popupClass } from './styles';

// Demo only: these choices change what the chip shows, never the generation request.
// The model still copies the clip's format (short side 720, its own framing).
const DEMO_RESOLUTIONS = ['480p', '720p', '1080p', '4K'] as const;
const DEMO_ASPECTS = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'Adaptive'] as const;
const DEFAULT_RESOLUTION = '720p';
const ADAPTIVE = 'Adaptive';

interface FormatChipsProps {
  model: ModelOption;
  source: Video | null;
  settings: ComposerSettings;
  onSettingsChange: (settings: ComposerSettings) => void;
}

/**
 * Resolution / aspect / length under the uploaded clip. Models with real format controls
 * (Seedance 2.5) edit the generation settings here, the same ones the settings popup shows.
 * Models that copy the source format (Kling O1 Edit) get a format picker for presenting
 * the product.
 */
const FormatChips = ({ model, source, settings, onSettingsChange }: FormatChipsProps) => {
  const { controls } = model;
  if (!source) return null;
  if (controls.resolution || controls.aspect || controls.duration) {
    return <SettingsPicker model={model} settings={settings} onSettingsChange={onSettingsChange} />;
  }

  // Keyed by clip so a new upload starts from that clip's own format.
  return <FormatPicker key={source.id} model={model} source={source} />;
};

const SettingsPicker = ({
  model,
  settings,
  onSettingsChange,
}: Omit<FormatChipsProps, 'source'>) => {
  const popover = useScrollClosingPopover();
  const { controls } = model;
  const update = (patch: Partial<ComposerSettings>) => {
    onSettingsChange({ ...settings, ...patch });
  };

  const values = [
    controls.resolution ? settings.resolution : null,
    controls.aspect ? settings.aspect : null,
    controls.duration ? settings.duration : null,
  ].filter((value): value is string => Boolean(value));

  return (
    <Popover.Root {...popover.root}>
      <ChipsTrigger values={values} triggerRef={popover.triggerRef} />
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={10} className="z-50">
          <Popover.Popup className={`${popupClass} w-[min(18rem,calc(100vw-2rem))] p-4 text-sm`}>
            <Popover.Title className="text-sm font-semibold">Output format</Popover.Title>
            <div className="mt-3 space-y-3">
              {controls.resolution && (
                <Field label="Resolution">
                  <Chips
                    options={RESOLUTIONS}
                    value={settings.resolution}
                    onChange={(resolution) => update({ resolution })}
                  />
                </Field>
              )}
              {controls.aspect && (
                <Field label="Aspect ratio">
                  <Chips
                    options={ASPECT_RATIOS}
                    value={settings.aspect}
                    onChange={(aspect) => update({ aspect })}
                  />
                </Field>
              )}
              {controls.duration && (
                <Field label="Duration">
                  <Chips
                    options={DURATIONS}
                    value={settings.duration}
                    onChange={(duration) => update({ duration })}
                  />
                </Field>
              )}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
};

const ChipsTrigger = ({
  values,
  triggerRef,
}: {
  values: string[];
  triggerRef: Ref<HTMLButtonElement>;
}) => {
  return (
    <Popover.Trigger
      ref={triggerRef}
      aria-label={`Output format: ${values.join(', ')}`}
      className={`flex h-9 shrink-0 items-center gap-2 rounded-control border border-white/10 px-3 ${controlText} text-inspire ${ghostHover}`}
    >
      <Sliders className="size-3.5 shrink-0" />
      {values.map((value, index) => (
        <span key={index} className="flex items-center gap-2 whitespace-nowrap tabular-nums">
          {index > 0 && <span className="h-3 w-px bg-border" aria-hidden />}
          {value}
        </span>
      ))}
    </Popover.Trigger>
  );
};

const FormatPicker = ({ model, source }: { model: ModelOption; source: Video }) => {
  const popover = useScrollClosingPopover();
  const sourceAspect = aspectLabel(source.width, source.height);
  const [resolution, setResolution] = useState<string>(DEFAULT_RESOLUTION);
  const [aspect, setAspect] = useState<string>(
    sourceAspect && (DEMO_ASPECTS as readonly string[]).includes(sourceAspect) ? sourceAspect : ADAPTIVE,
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
    <Popover.Root {...popover.root}>
      <ChipsTrigger values={values} triggerRef={popover.triggerRef} />
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={10} className="z-50">
          <Popover.Popup className={`${popupClass} w-[min(18rem,calc(100vw-2rem))] p-4 text-sm`}>
            <Popover.Title className="text-sm font-semibold">Output format</Popover.Title>
            <div className="mt-3 space-y-3">
              <Field label="Resolution">
                <Chips options={DEMO_RESOLUTIONS} value={resolution} onChange={setResolution} />
              </Field>
              <Field label="Aspect ratio">
                <Chips options={DEMO_ASPECTS} value={aspect} onChange={setAspect} />
              </Field>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
};

export default FormatChips;
