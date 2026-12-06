import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Check, Close, ImageAdd, Prohibit, Shuffle, TimeMachine } from '@/components/icons';
import { cn } from 'cn';
import { REFERENCE_IMAGE_TYPES } from '@/lib/options';
import {
  MAX_TOUR_STYLES,
  PICKER_PRESETS,
  STYLE_INTENSITIES,
  TIME_MACHINE_IDS,
  getStylePreset,
} from '@/lib/style-presets';
import type { ReferenceImage, StylePreset } from '@/lib/types';
import StylePreview from './StylePreview';
import UploadDialog from './UploadDialog';
import type { StyleChoice } from '@/hooks/useStyleChoice';

interface StylePickerProps {
  open: boolean;
  onClose: () => void;
  choice: StyleChoice;
  upload: ReferenceImage | null;
  canUpload: boolean;
  onUpload: (file: File) => void;
  onRemoveUpload: (id: string) => void;
}

const StylePicker = ({
  open,
  onClose,
  choice,
  upload,
  canUpload,
  onUpload,
  onRemoveUpload,
}: StylePickerProps) => {
  const [uploadOpen, setUploadOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !uploadOpen) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, uploadOpen, onClose]);

  if (!open) return null;

  const nothingChosen = choice.ids.length === 0 && !upload;

  const pick = (id: string) => {
    if (upload) onRemoveUpload(upload.id);
    choice.toggle(id);
  };

  const chooseNone = () => {
    choice.clear();
    if (upload) onRemoveUpload(upload.id);
  };

  return (
    <>
      {/* Clicking anything behind the picker closes it, so settings can't change unseen. */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-40 animate-in bg-black/60 backdrop-blur-[2px] fade-in-0 duration-200 lg:left-[408px]"
      />
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-y-0 left-0 z-40 hidden w-[408px] animate-in bg-black/30 fade-in-0 duration-200 lg:block"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-label="Styles"
        tabIndex={-1}
        className="fixed inset-0 z-50 flex animate-in flex-col bg-[#151517] outline-none fade-in-0 slide-in-from-left-4 duration-200 lg:inset-y-2 lg:right-auto lg:left-[416px] lg:w-[460px] lg:rounded-[22px] lg:border lg:border-white/[0.06] lg:shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
      >
        <UploadDialog
          open={uploadOpen}
          title="Upload a style image"
          onOpenChange={setUploadOpen}
          accept={REFERENCE_IMAGE_TYPES.join(',')}
          hint="One style or look image · PNG, JPG or WebP"
          onFiles={(files) => {
            if (!files[0]) return;
            choice.clear();
            onUpload(files[0]);
          }}
        />

        <header className="flex items-center justify-between gap-3 px-5 pt-5">
          <h2 className="text-xl font-bold tracking-tight">Styles</h2>
          <button
            type="button"
            aria-label="Close styles"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-white/[0.06] hover:text-white"
          >
            <Close className="size-4" />
          </button>
        </header>

        <div className="px-5 pt-4">
          <TourSwitch tour={choice.tour} onChange={choice.setTour} />
          <p className="mt-2 px-1 text-xs font-normal text-faint">
            {choice.tour
              ? `Pick up to ${MAX_TOUR_STYLES} — each variation comes back in its own style.`
              : 'One look for every variation.'}
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-4">
          <div className="grid grid-cols-3 gap-2.5">
            <TimeMachineTile
              active={sameIds(choice.ids, TIME_MACHINE_IDS)}
              onClick={() => {
                if (upload) onRemoveUpload(upload.id);
                choice.timeMachine();
              }}
            />

            {!choice.tour && (
              <>
                <UtilityTile
                  label="None"
                  icon={<Prohibit className="size-6" />}
                  selected={nothingChosen}
                  onClick={chooseNone}
                />
                <UtilityTile
                  label={upload ? 'Your image' : 'Upload yours'}
                  icon={
                    upload ? (
                      <img src={upload.previewUrl} alt="" className="size-full object-cover" />
                    ) : (
                      <ImageAdd className="size-6" />
                    )
                  }
                  filled={Boolean(upload)}
                  selected={Boolean(upload)}
                  disabled={!upload && !canUpload}
                  onClick={() => setUploadOpen(true)}
                />
              </>
            )}

            {PICKER_PRESETS.map((preset) => {
              const order = choice.ids.indexOf(preset.id);
              return (
                <PresetTile
                  key={preset.id}
                  preset={preset}
                  order={order}
                  tour={choice.tour}
                  disabled={order < 0 && choice.isFull}
                  onClick={() => pick(preset.id)}
                />
              );
            })}
          </div>
        </div>

        <footer className="border-t border-white/[0.06] px-5 pt-3 pb-4">
          {/* Twists carry their own full instruction, so intensity only matters for looks. */}
          {choice.presets.some((preset) => !preset.twist) && (
            <div className="mb-3">
              <div className="flex items-baseline justify-between gap-2 px-1">
                <span className="text-xs font-medium text-faint">Intensity</span>
                <span className="text-xs font-normal text-muted-foreground">
                  {STYLE_INTENSITIES.find((item) => item.value === choice.intensity)?.hint}
                </span>
              </div>
              <div role="radiogroup" aria-label="Intensity" className="mt-1.5 grid grid-cols-3 gap-1 rounded-[12px] bg-white/[0.04] p-1">
                {STYLE_INTENSITIES.map((item) => {
                  const active = item.value === choice.intensity;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => choice.setIntensity(item.value)}
                      className={cn(
                        'h-8 rounded-[9px] text-xs font-semibold transition-colors duration-200',
                        active ? 'bg-white text-black' : 'text-muted-foreground hover:text-white',
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (upload) onRemoveUpload(upload.id);
                choice.surprise();
              }}
              className="flex h-10 items-center gap-2 rounded-[12px] bg-white/[0.04] px-3 text-xs font-medium text-inspire transition-colors duration-200 hover:bg-white/[0.08] hover:text-white"
            >
              <Shuffle className="size-4" />
              Surprise me
            </button>
            <span className="ml-auto truncate text-xs font-normal text-faint">
              {selectionLabel(choice, upload)}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="h-10 shrink-0 rounded-[12px] bg-action px-5 text-sm font-semibold text-black transition-colors duration-150 hover:bg-action-hover"
            >
              Done
            </button>
          </div>
        </footer>
      </div>
    </>
  );
};

// Focus counts as hover so keyboard users see the preview play too.
const useHover = () => {
  const [on, setOn] = useState(false);
  const enter = () => setOn(true);
  const leave = () => setOn(false);
  return {
    on,
    props: { onPointerEnter: enter, onPointerLeave: leave, onFocus: enter, onBlur: leave },
  };
};

const sameIds = (a: readonly string[], b: readonly string[]): boolean => {
  return a.length === b.length && a.every((id, index) => id === b[index]);
};

const TimeMachineTile = ({ active, onClick }: { active: boolean; onClick: () => void }) => {
  const hover = useHover();
  const withPreview = TIME_MACHINE_IDS.every((id) => getStylePreset(id)?.preview);
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      {...hover.props}
      className={cn(
        'relative col-span-3 flex items-center gap-3 overflow-hidden rounded-[14px] px-4 text-left transition-[box-shadow] duration-200',
        withPreview
          ? 'h-28 items-end pb-3'
          : 'h-16 bg-[linear-gradient(100deg,#57534e_0%,#a8a29e_22%,#f472b6_50%,#38bdf8_78%,#0f172a_100%)]',
        active
          ? 'shadow-[0_0_0_2px_var(--action),0_8px_24px_rgba(255,71,255,0.25)]'
          : 'shadow-[0_0_0_1px_rgba(255,255,255,0.08)]',
      )}
    >
      {withPreview && (
        <span className="absolute inset-0 flex gap-px">
          {TIME_MACHINE_IDS.map((id) => (
            <StylePreview key={id} id={id} playing={hover.on} className="relative flex-1" />
          ))}
          <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        </span>
      )}
      <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-black/30 text-white backdrop-blur-sm">
        <TimeMachine className="size-5" weight="fill" />
      </span>
      <span className="relative min-w-0 flex-1 [text-shadow:0_1px_4px_rgba(0,0,0,0.6)]">
        <span className="block text-[14px] leading-5 font-semibold text-white">Time machine</span>
        <span className="block truncate text-[11px] font-normal text-white/85">
          Same scene in 1920s · 1980s · 2080
        </span>
      </span>
      {active && (
        <span className="relative grid size-6 place-items-center rounded-full bg-action text-black">
          <Check className="size-3.5" weight="bold" />
        </span>
      )}
    </button>
  );
};

const selectionLabel = (choice: StyleChoice, upload: ReferenceImage | null): string => {
  if (upload) return 'Your image';
  if (choice.tour) return `${choice.ids.length}/${MAX_TOUR_STYLES} styles`;
  return choice.presets[0]?.name ?? 'No style';
};

const TourSwitch = ({ tour, onChange }: { tour: boolean; onChange: (tour: boolean) => void }) => {
  const options = [
    { value: true, label: 'Style tour' },
    { value: false, label: 'One style' },
  ];
  return (
    <div role="radiogroup" aria-label="Style mode" className="grid h-10 grid-cols-2 rounded-[12px] bg-white/[0.04] p-1">
      {options.map((option) => {
        const active = option.value === tour;
        return (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-[9px] text-xs font-semibold transition-colors duration-200',
              active ? 'bg-white/[0.1] text-white' : 'text-white/50 hover:text-white/80',
            )}
          >
            {option.label}
            {option.value && (
              <span className="rounded bg-action/20 px-1 py-px text-[10px] font-bold text-action">NEW</span>
            )}
          </button>
        );
      })}
    </div>
  );
};

interface PresetTileProps {
  preset: StylePreset;
  order: number;
  tour: boolean;
  disabled: boolean;
  onClick: () => void;
}

const PresetTile = ({ preset, order, tour, disabled, onClick }: PresetTileProps) => {
  const selected = order >= 0;
  const hover = useHover();
  const media = 'absolute inset-0 transition-transform duration-300 group-hover/tile:scale-105';
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      title={preset.tagline}
      onClick={onClick}
      {...hover.props}
      className={cn(
        'group/tile relative aspect-[4/5] overflow-hidden rounded-[14px] text-left outline-offset-2 transition-[transform,box-shadow,opacity] duration-200 hover:-translate-y-0.5 disabled:opacity-35 disabled:hover:translate-y-0',
        selected
          ? 'shadow-[0_0_0_2px_var(--action),0_8px_24px_rgba(255,71,255,0.25)]'
          : 'shadow-[0_0_0_1px_rgba(255,255,255,0.08)]',
      )}
    >
      {preset.preview ? (
        <StylePreview id={preset.id} playing={hover.on} className={media} />
      ) : (
        <StyleSwatch preset={preset} className={media} />
      )}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2.5 pt-8 pb-2">
        <span className="block truncate text-[13px] leading-4 font-semibold text-white">{preset.name}</span>
        <span className="mt-0.5 block truncate text-[10px] leading-3 font-normal text-white/65">
          {preset.tagline}
        </span>
      </span>
      {preset.isNew && (
        <span className="absolute top-2 left-2 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-bold text-action backdrop-blur-sm">
          NEW
        </span>
      )}
      {selected && (
        <span className="absolute top-2 right-2 grid size-6 animate-in place-items-center rounded-full bg-action text-xs font-bold text-black zoom-in-50 duration-150">
          {tour ? order + 1 : <Check className="size-3.5" weight="bold" />}
        </span>
      )}
    </button>
  );
};

interface UtilityTileProps {
  label: string;
  icon: ReactNode;
  selected: boolean;
  filled?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

const UtilityTile = ({ label, icon, selected, filled, disabled, onClick }: UtilityTileProps) => {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      title={disabled ? 'The model’s reference limit is used up — remove a character first' : undefined}
      className={cn(
        'relative flex aspect-[4/5] flex-col items-center justify-center gap-2 overflow-hidden rounded-[14px] border border-dashed text-muted-foreground transition-colors duration-200 hover:bg-white/[0.04] hover:text-white disabled:opacity-35',
        selected ? 'border-action text-white' : 'border-white/15',
      )}
    >
      {filled ? <span className="absolute inset-0">{icon}</span> : icon}
      <span
        className={cn(
          'text-xs font-semibold',
          filled && 'absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2 pt-6 pb-2 text-white',
        )}
      >
        {label}
      </span>
    </button>
  );
};

export const StyleSwatch = ({
  preset,
  className,
  style,
}: {
  preset: StylePreset;
  className?: string;
  style?: CSSProperties;
}) => {
  const Icon = preset.icon;
  return (
    <span className={cn('grid place-items-center', className)} style={{ ...style, background: preset.swatch }}>
      <span
        className={cn(
          'grid size-[38%] max-h-12 max-w-12 min-h-5 min-w-5 place-items-center rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] backdrop-blur-sm',
          preset.light ? 'bg-black/15 text-black/70' : 'bg-white/20 text-white',
        )}
      >
        <Icon className="size-1/2" weight="fill" />
      </span>
    </span>
  );
};

export default StylePicker;
