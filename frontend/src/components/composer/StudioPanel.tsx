import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Lightbulb, Spinner } from '@/components/icons';
import useComposer from '@/hooks/useComposer';
import useCredits from '@/hooks/useCredits';
import { getModel, VARIATION_COUNTS } from '@/lib/options';
import type { StudioMode, GeneratePhase } from '@/lib/types';
import { cn } from 'cn';
import FormatChips from './FormatChips';
import GenerateButton from './GenerateButton';
import InspireButton from './InspireButton';
import ModelPicker from './ModelPicker';
import ModeSwitch from './ModeSwitch';
import ObjectPicker from './ObjectPicker';
import ReferenceSlot from './ReferenceSlot';
import SettingsPanel from './SettingsPanel';
import SourceSlot from './SourceSlot';
import { ACTIVE_PILL_STYLE } from './modes';
import { cardClass } from './styles';
import StylePicker from './StylePicker';
import StyleSlot from './StyleSlot';
import TrimDialog from './TrimDialog';

const PROMPT_LIMIT = 500;
const MAX_VARIATIONS = Math.max(...VARIATION_COUNTS);
const PROMPT_CLOSED_HEIGHT = 24;
const PROMPT_OPEN_HEIGHT = 96;

const placeholders: Record<StudioMode, string> = {
  motion: 'Describe the new look',
  object: 'Describe what to swap in, e.g. “replace the sneakers with red boots”…',
};

interface StudioPanelProps {
  onStartTour?: () => void;
}

type Missing = 'source' | 'direction';

const FLASH_MS = 1600;

const flashClass = (on: boolean) =>
  cn(
    'transition-shadow duration-300',
    on && 'shadow-[0_0_0_2px_var(--action),0_0_28px_rgba(255,71,255,0.35)]',
  );

const useFlash = () => {
  const [flash, setFlash] = useState<Missing | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const point = (target: Missing) => {
    window.clearTimeout(timer.current);
    setFlash(target);
    timer.current = window.setTimeout(() => setFlash(null), FLASH_MS);
  };
  return { flash, point };
};

const StudioPanel = ({ onStartTour }: StudioPanelProps) => {
  const composer = useComposer();
  const { remaining } = useCredits();
  const model = getModel(composer.model);
  const [promptFocused, setPromptFocused] = useState(false);
  const [stylesOpen, setStylesOpen] = useState(false);
  const { scrollRef, atEnd } = useScrolledToEnd();
  const { styleChoice } = composer;
  const promptOpen = Boolean(composer.prompt.trim()) || promptFocused || composer.isInspiring;

  // A preset style is enough direction on its own; a prompt is then optional.
  const hasDirection = Boolean(composer.prompt.trim()) || styleChoice.presets.length > 0;
  const canGenerate = Boolean(
    composer.source &&
      hasDirection &&
      !composer.isGenerating &&
      !composer.isSourcePreparing &&
      !composer.referencesUploading &&
      !composer.referenceIssue &&
      !composer.sourceIssue &&
      !composer.costIssue,
  );
  const phase: GeneratePhase =
    composer.isUploading || composer.referencesUploading
      ? 'uploading'
      : composer.isSourcePreparing
        ? 'preparing'
        : composer.isGenerating
          ? 'generating'
          : 'ready';
  const blockedReason = !composer.source
    ? 'Add a source video first'
    : !hasDirection
      ? composer.mode === 'motion'
        ? 'Add a prompt or pick a style'
        : 'Add a prompt saying what to change'
      : composer.isSourcePreparing
        ? 'Your video is still being prepared'
        : composer.referencesUploading
          ? 'Reference images are still uploading'
          : (composer.referenceIssue ?? composer.sourceIssue ?? composer.costIssue);

  const closeStyles = useCallback(() => setStylesOpen(false), []);

  const missing: Missing | null = !composer.source ? 'source' : !hasDirection ? 'direction' : null;
  const { flash, point } = useFlash();
  const sourceRef = useRef<HTMLDivElement>(null);
  const directionRef = useRef<HTMLDivElement>(null);
  const pointAtMissing = () => {
    if (!missing) return;
    const target = missing === 'source' ? sourceRef.current : directionRef.current;
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    point(missing);
  };

  const styleReference = composer.references.find((reference) => reference.kind === 'style') ?? null;
  const elementReferences = composer.references.filter((reference) => reference.kind !== 'style');
  const referenceRoom = composer.maxReferences - composer.references.length;
  const source = composer.source;
  const sourceReady = Boolean(source && (source.status ?? 'READY') === 'READY');

  return (
    <aside
      aria-label="Studio"
      className="flex flex-col border-white/[0.06] bg-[linear-gradient(180deg,#18181b_0%,#151517_45%,#101012_100%)] lg:m-2 lg:mr-0 lg:w-[400px] lg:shrink-0 lg:overflow-hidden lg:rounded-[22px] lg:border"
    >
      <div
        ref={scrollRef}
        className="flex flex-col gap-2.5 p-3 *:shrink-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <header className="mb-6 flex h-14 items-center justify-between gap-2 pl-2">
          <span className="truncate text-2xl font-bold tracking-tight">Picsart Variants</span>
          {onStartTour && (
            <TourButton onClick={onStartTour} />
          )}
        </header>

        <div data-tour="mode">
          <ModeSwitch value={composer.mode} onChange={composer.setMode} />
        </div>

        {composer.mode === 'motion' && (
          <div data-tour="style" className={cn('rounded-[16px]', flashClass(flash === 'direction'))}>
            <StyleSlot
              choice={styleChoice}
              upload={styleReference}
              canUpload={referenceRoom > 0}
              onOpen={() => setStylesOpen((open) => !open)}
              onUpload={(file) => void composer.addReferences([file], 'style')}
              onRemoveUpload={composer.removeReference}
              onRetryUpload={composer.retryReference}
            />
          </div>
        )}

        <div data-tour="inputs" className="flex flex-col gap-2.5">
          <div ref={sourceRef} className={cn('rounded-[16px]', flashClass(flash === 'source'))}>
          <SourceSlot
            source={composer.source}
            isUploading={composer.isUploading}
            uploadProgress={composer.uploadProgress}
            onUpload={composer.uploadSource}
            onRemove={composer.removeSource}
            onEditTrim={composer.canEditTrim ? composer.editTrim : undefined}
            cue={composer.sourceCue}
            footer={
              <FormatChips
                model={model}
                source={composer.source}
                settings={composer.settings}
                onSettingsChange={composer.setSettings}
              />
            }
          />
          </div>

          {composer.isSourcePreparing && (
            <Note>
              <Spinner className="size-3.5 animate-spin" />
              Preparing your video — Generate unlocks when it's ready.
            </Note>
          )}
          {composer.sourceNotice && !composer.sourceIssue && <Note>{composer.sourceNotice}</Note>}
          {composer.sourceIssue && <Note alert>{composer.sourceIssue}</Note>}

          {composer.mode === 'object' && source && sourceReady && (
            <ObjectPicker
              source={source}
              picks={composer.objectPicks}
              references={elementReferences}
              onAdd={composer.addObjectPick}
              onUpdate={composer.updateObjectPick}
              onRemove={composer.removeObjectPick}
            />
          )}

          <ReferenceSlot
            references={elementReferences}
            room={referenceRoom}
            onAdd={(files) => void composer.addReferences(files)}
            onRemove={composer.removeReference}
            onKindChange={composer.setReferenceKind}
            onRetry={composer.retryReference}
            library={composer.library}
            onAddFromLibrary={composer.addLibraryReference}
            onSaveToLibrary={composer.saveToLibrary}
            onRemoveFromLibrary={composer.removeFromLibrary}
          />
          {composer.referenceIssue && <Note alert>{composer.referenceIssue}</Note>}
        </div>

        <section
          ref={directionRef}
          data-tour="prompt"
          className={cn(cardClass, 'p-3 focus-within:border-white/20', flashClass(flash === 'direction'))}
        >
          <div className="flex items-center gap-2 pl-1">
            <label htmlFor="studio-prompt" className="cursor-pointer text-[15px] font-semibold">
              Prompt
            </label>
            <InspireButton
              hasPrompt={Boolean(composer.prompt.trim()) && !composer.isInspiring}
              loading={composer.isInspiring}
              disabled={composer.isGenerating}
              onInspire={composer.inspire}
            />
          </div>
          <textarea
            id="studio-prompt"
            ref={composer.promptRef}
            value={composer.prompt}
            onChange={(event) => composer.setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && canGenerate) {
                event.preventDefault();
                composer.generate();
              }
            }}
            onFocus={() => setPromptFocused(true)}
            onBlur={() => setPromptFocused(false)}
            maxLength={PROMPT_LIMIT}
            style={{ height: promptOpen ? PROMPT_OPEN_HEIGHT : PROMPT_CLOSED_HEIGHT }}
            placeholder={placeholders[composer.mode]}
            className={cn(
              'mt-2 block w-full resize-none bg-transparent px-1 text-sm leading-6 font-normal outline-none transition-[height] duration-200 ease-out placeholder:text-faint',
              !promptOpen && 'cursor-text overflow-hidden',
            )}
          />
          {promptOpen && (
            <p className="px-1 text-right text-[11px] font-normal text-faint tabular-nums">
              {composer.prompt.length}/{PROMPT_LIMIT}
            </p>
          )}
        </section>

        <ModelPicker model={composer.model} onChange={composer.setModel} />

        <SettingsPanel
          model={composer.model}
          settings={composer.settings}
          estimate={composer.estimate}
          onSettingsChange={composer.setSettings}
          variationCount={composer.variationCount}
          grid={
            composer.isGrid
              ? {
                  rows: composer.gridRows,
                  columns: composer.gridColumns,
                  cells: composer.gridCells,
                  max: MAX_VARIATIONS,
                  onToggle: composer.toggleGridCell,
                }
              : null
          }
          creditLimit={composer.creditLimit}
          onCreditLimitChange={composer.setCreditLimit}
          remaining={remaining}
          costIssue={composer.costIssue}
        />
      </div>

      {/* Pinned so Generate is always one glance away, however long the panel gets. */}
      {/* No divider: the panel fades into the footer, so Generate sits on a soft shadow. */}
      <div
        data-tour="generate"
        className={cn(
          'sticky bottom-0 bg-[#101012] p-3 before:pointer-events-none before:absolute before:inset-x-0 before:-top-20 before:h-20 before:bg-gradient-to-b before:from-transparent before:to-[#101012] before:transition-opacity before:duration-200 lg:rounded-b-[22px]',
          atEnd && 'lg:before:opacity-0',
        )}
      >
        <GenerateButton
          phase={phase}
          uploadPercent={composer.isUploading ? composer.uploadProgress : null}
          disabled={!canGenerate}
          cost={composer.cost}
          costBreakdown={composer.estimate.breakdown}
          blockedReason={blockedReason}
          onClick={composer.generate}
          onBlockedClick={pointAtMissing}
        />
        {phase === 'ready' && blockedReason ? (
          <p role="status" className="mt-2 text-center text-[11px] font-medium text-action">
            {blockedReason}
          </p>
        ) : (
          <p className="mt-2 text-center text-[11px] font-normal text-faint">
            <span className="tabular-nums">{remaining}</span> credits left · Ctrl/⌘ + Enter to generate
          </p>
        )}
      </div>

      <StylePicker
        open={stylesOpen && composer.mode === 'motion'}
        onClose={closeStyles}
        choice={styleChoice}
        upload={styleReference}
        canUpload={referenceRoom > 0 || Boolean(styleReference)}
        onUpload={(file) => void composer.addReferences([file], 'style')}
        onRemoveUpload={composer.removeReference}
      />

      <TrimDialog
        pending={composer.pendingTrim}
        windowSeconds={model.maxSourceSeconds}
        minSeconds={model.minSourceSeconds}
        onConfirm={composer.confirmTrim}
        onCancel={composer.cancelTrim}
      />
    </aside>
  );
};

/**
 * Whether the panel is scrolled to the bottom. The fade over the Generate footer hides there,
 * so the last row isn't dimmed and needs no extra padding to clear it.
 */
const useScrolledToEnd = () => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(true);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const measure = () =>
      setAtEnd(scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 2);
    measure();
    scroller.addEventListener('scroll', measure, { passive: true });
    // Content grows and shrinks (uploads, object picks, mode switch) without any scrolling.
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    for (const child of scroller.children) observer.observe(child);
    const mutations = new MutationObserver(() => {
      for (const child of scroller.children) observer.observe(child);
      measure();
    });
    mutations.observe(scroller, { childList: true });
    return () => {
      scroller.removeEventListener('scroll', measure);
      observer.disconnect();
      mutations.disconnect();
    };
  }, []);

  return { scrollRef, atEnd };
};

/** On hover it wears the same frosted pill as the selected mode and the Explore tab. */
const TourButton = ({ onClick }: { onClick: () => void }) => {
  const [lit, setLit] = useState(false);
  return (
    <button
      type="button"
      aria-label="Replay the studio tour"
      title="Replay the studio tour"
      onClick={onClick}
      onPointerEnter={() => setLit(true)}
      onPointerLeave={() => setLit(false)}
      onFocus={() => setLit(true)}
      onBlur={() => setLit(false)}
      style={lit ? ACTIVE_PILL_STYLE : undefined}
      className={cn(
        'flex h-8 items-center gap-1.5 rounded-[10px] border border-transparent px-3 text-sm font-medium transition-colors duration-200',
        lit ? 'text-white' : 'text-muted-foreground',
      )}
    >
      <Lightbulb className="size-4" />
      Tour
    </button>
  );
};

const Note = ({ alert = false, children }: { alert?: boolean; children: ReactNode }) => {
  return (
    <p
      role={alert ? 'alert' : 'status'}
      className={cn(
        'flex items-center gap-2 px-2 text-xs font-normal',
        alert ? 'text-destructive' : 'text-muted-foreground',
      )}
    >
      {children}
    </p>
  );
};

export default StudioPanel;
