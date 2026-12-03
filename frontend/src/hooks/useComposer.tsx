import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { useCredits } from '@/hooks/useCredits';
import { getErrorMessage, getVideo, uploadVideo } from '@/lib/api';
import { ENHANCE_DIRECTIONS, requestPromptIdea } from '@/lib/inspire';
import { createMockGeneration } from '@/lib/mock';
import {
  DEFAULT_MODEL_ID,
  estimateCost,
  getModel,
  MAX_REFERENCE_BYTES,
  randomSeed,
  REFERENCE_IMAGE_TYPES,
  sourceLengthIssue,
  sourceLengthNotice,
  uploadAspectIssue,
  uploadLengthIssue,
} from '@/lib/options';
import { readVideoMeta, type LocalVideoMeta } from '@/lib/video-file';
import type { Template } from '@/lib/templates';
import type {
  ComposerSettings,
  Generation,
  GenerationInput,
  ReferenceImage,
  ReferenceKind,
  StudioMode,
  Video,
} from '@/lib/types';
import { videoGenerationSeconds } from '@/lib/types';

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
const GENERATION_DELAY = 2200;
const STATUS_POLL_MS = 2000;

export const DEFAULT_SETTINGS: ComposerSettings = {
  resolution: '1080p',
  aspect: '16:9',
  duration: '5s',
  variations: 4,
  seed: null,
};

function useComposerState() {
  const { remaining, spend } = useCredits();
  const [source, setSource] = useState<Video | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  /** A long local clip waiting for the user to pick its 10 s window before upload. */
  const [pendingTrim, setPendingTrim] = useState<{ file: File; meta: LocalVideoMeta } | null>(
    null,
  );
  const [uploadProgress, setUploadProgress] = useState(0);
  const [references, setReferences] = useState<ReferenceImage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState<StudioMode>('motion');
  const [model, setModel] = useState(DEFAULT_MODEL_ID);
  const [settings, setSettings] = useState<ComposerSettings>(DEFAULT_SETTINGS);
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isInspiring, setIsInspiring] = useState(false);

  const promptRef = useRef<HTMLTextAreaElement>(null);
  const progressTimer = useRef<number | null>(null);
  const finishTimer = useRef<number | null>(null);
  const referencesRef = useRef(references);
  const inspireAbort = useRef<AbortController | null>(null);
  const typingTimer = useRef<number | null>(null);
  const recentIdeas = useRef<string[]>([]);

  useEffect(() => {
    referencesRef.current = references;
  }, [references]);

  const modelOption = getModel(model);
  const maxReferences = modelOption.maxReferenceImages;
  const estimate = estimateCost({
    model: modelOption,
    duration: settings.duration,
    resolution: settings.resolution,
    variations: settings.variations,
    sourceSeconds: source ? videoGenerationSeconds(source) : null,
  });
  const cost = estimate.credits;
  // Older records have no status — treat them as ready.
  const sourceStatus = source ? (source.status ?? 'READY') : null;
  const isSourcePreparing = sourceStatus === 'UPLOADED' || sourceStatus === 'PROCESSING';
  const sourceIssue =
    sourceStatus === 'FAILED'
      ? (source?.processingError ?? 'We could not process this video. Try another clip.')
      : isSourcePreparing
        ? null
        : sourceLengthIssue(modelOption, source?.durationSeconds);
  // Original length decides the note: the processed copy is already ≤ 10 s.
  const sourceNotice = sourceStatus === 'FAILED' ? null : describeWindow(source, modelOption);

  // Poll the backend while the source is still being processed (Stage 3).
  const sourceId = source?.id;
  useEffect(() => {
    if (!sourceId || !isSourcePreparing) return;
    let cancelled = false;

    const timer = window.setInterval(async () => {
      try {
        const latest = await getVideo(sourceId);
        if (cancelled) return;
        // Ignore if the user switched sources meanwhile.
        setSource((current) => (current?.id === latest.id ? latest : current));
        if (latest.status === 'READY') {
          const issue = sourceLengthIssue(getModel(model), latest.durationSeconds);
          const notice = describeWindow(latest, getModel(model));
          if (issue) toast.warning(issue);
          else if (notice) toast(`Video ready · ${notice}`);
          else toast.success('Video ready');
        } else if (latest.status === 'FAILED') {
          toast.error(latest.processingError ?? 'We could not process this video.');
        }
      } catch {
        // Transient network error: keep polling.
      }
    }, STATUS_POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [sourceId, isSourcePreparing, model]);

  useEffect(() => {
    return () => {
      if (progressTimer.current !== null) {
        window.clearInterval(progressTimer.current);
      }
      if (finishTimer.current !== null) {
        window.clearTimeout(finishTimer.current);
      }
      inspireAbort.current?.abort();
      if (typingTimer.current !== null) window.clearInterval(typingTimer.current);
      referencesRef.current.forEach((reference) =>
        URL.revokeObjectURL(reference.previewUrl),
      );
    };
  }, []);

  /** Validate a picked file; long clips open the trim picker, others upload straight away. */
  async function uploadSource(file: File) {
    if (!file.type.startsWith('video/')) {
      toast.error('Choose a video file — MP4, MOV or WebM.');
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error('That file is too big. Try a video under 100 MB.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    // Fail fast on clips the server would reject before uploading them.
    const meta = await readVideoMeta(file);
    const issue =
      uploadLengthIssue(meta?.duration ?? null) ??
      (meta ? uploadAspectIssue(meta.width, meta.height) : null);
    if (issue) {
      toast.error(issue);
      setIsUploading(false);
      return;
    }

    if (meta && meta.duration > modelOption.maxSourceSeconds) {
      setIsUploading(false);
      setPendingTrim({ file, meta });
      return;
    }

    await sendUpload(file);
  }

  /** Upload with the window the user picked in the trim dialog. */
  async function confirmTrim(trimStartSeconds: number) {
    const pending = pendingTrim;
    if (!pending) return;
    setPendingTrim(null);
    setIsUploading(true);
    setUploadProgress(0);
    await sendUpload(pending.file, trimStartSeconds);
  }

  function cancelTrim() {
    setPendingTrim(null);
  }

  async function sendUpload(file: File, trimStartSeconds?: number) {
    try {
      const video = await uploadVideo(file, setUploadProgress, { trimStartSeconds });
      setSource(video);
      const status = video.status ?? 'READY';
      if (status === 'READY') {
        const issue = sourceLengthIssue(modelOption, video.durationSeconds);
        const notice = describeWindow(video, modelOption);
        if (issue) toast.warning(issue);
        else if (notice) toast(`Video ready · ${notice}`);
        else toast.success('Video ready');
      } else if (status === 'FAILED') {
        toast.error(video.processingError ?? 'We could not process this video.');
      }
      // UPLOADED / PROCESSING: the polling effect takes over.
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsUploading(false);
    }
  }

  function selectSource(video: Video) {
    setSource(video);
  }

  function removeSource() {
    setSource(null);
  }

  function addReferences(files: File[]) {
    const room = maxReferences - references.length;
    if (room <= 0) {
      toast.error(`${modelOption.label} takes up to ${maxReferences} reference images.`);
      return;
    }

    const accepted: ReferenceImage[] = [];
    for (const file of files) {
      if (!REFERENCE_IMAGE_TYPES.includes(file.type)) {
        toast.error(`${file.name}: use a PNG, JPG or WebP image.`);
        continue;
      }
      if (file.size > MAX_REFERENCE_BYTES) {
        toast.error(`${file.name}: keep images under 10 MB.`);
        continue;
      }
      if (accepted.length >= room) {
        toast.error(`Only ${maxReferences} reference images fit.`);
        break;
      }
      accepted.push({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
        // Edit mode usually swaps in a product; Create mode usually brings a character.
        kind: mode === 'object' ? 'product' : 'character',
      });
    }

    if (accepted.length) {
      setReferences((current) => [...current, ...accepted]);
    }
  }

  function setReferenceKind(id: string, kind: ReferenceKind) {
    setReferences((current) =>
      current.map((reference) => (reference.id === id ? { ...reference, kind } : reference)),
    );
  }

  function removeReference(id: string) {
    setReferences((current) => {
      const target = current.find((reference) => reference.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return current.filter((reference) => reference.id !== id);
    });
  }

  function applyTemplate(template: Template) {
    setPrompt(template.prompt);
    setMode(template.mode);
    // Focus after the page that holds the composer has rendered.
    window.setTimeout(() => promptRef.current?.focus(), 0);
  }

  function stopTyping() {
    if (typingTimer.current !== null) {
      window.clearInterval(typingTimer.current);
      typingTimer.current = null;
    }
  }

  /** Reveal text a few characters at a time, like a streamed AI answer. */
  function typeIn(text: string) {
    stopTyping();
    const step = Math.max(2, Math.ceil(text.length / 30));
    let shown = 0;
    setPrompt('');
    typingTimer.current = window.setInterval(() => {
      shown = Math.min(text.length, shown + step);
      setPrompt(text.slice(0, shown));
      if (shown >= text.length) {
        stopTyping();
        promptRef.current?.focus();
      }
    }, 16);
  }

  /** Empty prompt → new idea; typed prompt → enhanced version of it (optionally in a direction). */
  async function inspire(directionId?: string) {
    if (isInspiring) return;
    stopTyping();
    inspireAbort.current?.abort();
    const controller = new AbortController();
    inspireAbort.current = controller;
    setIsInspiring(true);

    try {
      const result = await requestPromptIdea(
        { mode, prompt, source, recent: recentIdeas.current, directionId },
        controller.signal,
      );
      recentIdeas.current = [result.prompt, ...recentIdeas.current].slice(0, 20);
      typeIn(result.prompt);
      if (result.action === 'enhance') {
        const label = ENHANCE_DIRECTIONS.find((item) => item.id === directionId)?.label;
        toast.success(
          label && directionId !== 'just' ? `Prompt enhanced · ${label}` : 'Prompt enhanced',
        );
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        toast.error(getErrorMessage(error));
      }
    } finally {
      if (inspireAbort.current === controller) {
        inspireAbort.current = null;
        setIsInspiring(false);
      }
    }
  }

  /** Typing while an idea streams in hands control back to the user. */
  function editPrompt(value: string) {
    stopTyping();
    setPrompt(value);
  }

  /** Charge credits and run one (mock) generation. Returns false if it couldn't start. */
  function startGeneration(input: GenerationInput): boolean {
    const price = estimateCost({
      model: getModel(input.model),
      duration: input.settings.duration,
      resolution: input.settings.resolution,
      variations: input.settings.variations,
      sourceSeconds: videoGenerationSeconds(input.video),
    }).credits;

    if (remaining < price) {
      toast.error(`Not enough credits — this needs ${price}, you have ${remaining}.`);
      return false;
    }

    setIsGenerating(true);
    spend(price);

    const generation = createMockGeneration(input);
    setGenerations((current) => [generation, ...current]);

    const startedAt = Date.now();

    progressTimer.current = window.setInterval(() => {
      const progress = Math.min(
        96,
        Math.round(((Date.now() - startedAt) / GENERATION_DELAY) * 100),
      );

      setGenerations((current) =>
        current.map((item) =>
          item.id === generation.id ? { ...item, progress } : item,
        ),
      );
    }, 100);

    finishTimer.current = window.setTimeout(() => {
      if (progressTimer.current !== null) {
        window.clearInterval(progressTimer.current);
      }

      setGenerations((current) =>
        current.map((item) =>
          item.id === generation.id
            ? {
                ...item,
                status: 'succeeded' as const,
                progress: 100,
                variations: item.variations.map((variation) => ({
                  ...variation,
                  status: 'succeeded' as const,
                })),
              }
            : item,
        ),
      );
      setIsGenerating(false);
      toast.success('Your variations are ready');
    }, GENERATION_DELAY);

    return true;
  }

  function generate() {
    const trimmed = prompt.trim();
    if (!source || !trimmed || isGenerating) return;

    if (isSourcePreparing) {
      toast('Your video is still being prepared');
      return;
    }

    if (sourceIssue) {
      toast.error(sourceIssue);
      return;
    }

    startGeneration({ video: source, mode, prompt: trimmed, model, settings, references });
  }

  /** Re-run a result with the same prompt, references and settings, and a fresh seed. */
  function moreLikeThis(generation: Generation): boolean {
    if (isGenerating) {
      toast('Wait for the current generation to finish');
      return false;
    }

    const nextSettings = { ...generation.settings, seed: randomSeed() };
    const started = startGeneration({
      video: generation.video,
      mode: generation.mode,
      prompt: generation.prompt,
      model: generation.model,
      settings: nextSettings,
      references: generation.referenceKinds.map((kind) => ({ kind })),
    });

    if (started) {
      // Mirror the run in the composer so the user can tweak and go again.
      setSource(generation.video);
      setPrompt(generation.prompt);
      setMode(generation.mode);
      setModel(generation.model);
      setSettings(nextSettings);
      toast.success(`More like this · seed ${nextSettings.seed}`);
    }
    return started;
  }

  return {
    source,
    isUploading,
    uploadProgress,
    references,
    prompt,
    mode,
    model,
    settings,
    cost,
    estimate,
    sourceIssue,
    sourceNotice,
    isSourcePreparing,
    pendingTrim,
    confirmTrim,
    cancelTrim,
    maxReferences,
    generations,
    isGenerating,
    isInspiring,
    promptRef,
    uploadSource,
    selectSource,
    removeSource,
    addReferences,
    removeReference,
    setReferenceKind,
    setPrompt: editPrompt,
    setMode,
    setModel,
    setSettings,
    applyTemplate,
    inspire,
    generate,
    moreLikeThis,
  };
}

export type ComposerValue = ReturnType<typeof useComposerState>;

const ComposerContext = createContext<ComposerValue | null>(null);

/** Composer state lives above the pages so Library/Explore can feed the Create page. */
export function ComposerProvider({ children }: { children: ReactNode }) {
  const value = useComposerState();
  return (
    <ComposerContext.Provider value={value}>{children}</ComposerContext.Provider>
  );
}

export function useComposer() {
  const value = useContext(ComposerContext);
  if (!value) {
    throw new Error('useComposer must be used inside ComposerProvider');
  }
  return value;
}

/**
 * Which part of the clip is used. Once processed: "Using 5–12 s of 22 s".
 * Before that, or on older rows: "only the first 10 s is used" for long clips.
 */
function describeWindow(video: Video | null, model: ReturnType<typeof getModel>): string | null {
  if (!video) return null;
  const total = video.durationSeconds;
  const start = video.trimStartSeconds ?? 0;
  const kept = video.processedDurationSeconds;
  if (total && kept && (start > 0 || total > kept + 0.05)) {
    const round = (value: number) => Math.round(value * 10) / 10;
    return `Using ${round(start)}–${round(start + kept)}s of ${round(total)}s.`;
  }
  return sourceLengthNotice(model, total);
}
