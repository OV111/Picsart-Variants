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
import {
  ApiError,
  cancelJob,
  createJob,
  demoScenarioFor,
  getErrorMessage,
  getJob,
  getVideo,
  isActive,
  listJobs,
  toGeneration,
  uploadReference,
  uploadVideo,
} from '@/lib/api';
import { ENHANCE_DIRECTIONS, requestPromptIdea } from '@/lib/inspire';
import {
  DEFAULT_MODEL_ID,
  estimateCost,
  getModel,
  MAX_REFERENCE_BYTES,
  randomSeed,
  MAX_STYLE_IMAGES,
  REFERENCE_IMAGE_TYPES,
  referenceImageIssue,
  sourceLengthIssue,
  sourceLengthNotice,
  uploadAspectIssue,
  uploadLengthIssue,
  VARIATION_COUNTS,
} from '@/lib/options';
import { readImageSize, readVideoMeta, type LocalVideoMeta } from '@/lib/video-file';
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
const STATUS_POLL_MS = 2000;
/** How often running jobs are re-fetched (backend recommends 2–5 s). */
const JOB_POLL_MS = 2500;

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
  const generationsRef = useRef(generations);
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
  const referencesUploading = references.some((reference) => reference.status === 'uploading');
  const referencesFailed = references.some((reference) => reference.status === 'failed');
  const referenceIssue = referencesFailed
    ? 'A reference image failed to upload — retry or remove it.'
    : null;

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

  // A demo clip has a fixed number of prepared results; asking for more would show the
  // same clip twice, so the count follows the clip as soon as it is picked.
  const sourceFilename = source?.originalFilename;
  useEffect(() => {
    if (!sourceFilename) return;
    let cancelled = false;
    void demoScenarioFor(sourceFilename).then((scenario) => {
      if (cancelled || !scenario) return;
      const variations = Math.min(scenario.resultCount, Math.max(...VARIATION_COUNTS));
      setSettings((current) => ({ ...current, variations }));
    });
    return () => {
      cancelled = true;
    };
  }, [sourceFilename]);

  function selectSource(video: Video) {
    setSource(video);
  }

  function removeSource() {
    setSource(null);
  }

  /**
   * Validate locally, then upload each image right away (in parallel).
   * kind 'style' (the Image box) keeps one image and replaces the previous one;
   * otherwise images join the Characters box. All count toward the model's cap.
   */
  async function addReferences(files: File[], kind?: ReferenceKind) {
    const isStyle = kind === 'style';
    const replacing = isStyle ? references.filter((reference) => reference.kind === 'style') : [];
    const room = isStyle
      ? Math.min(MAX_STYLE_IMAGES, maxReferences - (references.length - replacing.length))
      : maxReferences - references.length;
    if (room <= 0) {
      toast.error(`${modelOption.label} takes up to ${maxReferences} reference images in total.`);
      return;
    }

    const accepted: ReferenceImage[] = [];
    for (const file of files) {
      if (accepted.length >= room) {
        toast.error(`Only ${maxReferences} reference images fit.`);
        break;
      }
      if (!REFERENCE_IMAGE_TYPES.includes(file.type)) {
        toast.error(`${file.name}: use a PNG, JPG or WebP image.`);
        continue;
      }
      if (file.size > MAX_REFERENCE_BYTES) {
        toast.error(`${file.name}: keep images under 10 MB.`);
        continue;
      }
      const issue = referenceImageIssue(await readImageSize(file));
      if (issue) {
        toast.error(`${file.name}: ${issue}`);
        continue;
      }
      accepted.push({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
        // Edit mode usually swaps in a product; Create mode usually brings a character.
        kind: kind ?? (mode === 'object' ? 'product' : 'character'),
        status: 'uploading',
        referenceId: null,
        error: null,
      });
    }

    if (!accepted.length) return;
    replacing.forEach((reference) => URL.revokeObjectURL(reference.previewUrl));
    setReferences((current) => [
      ...current.filter((reference) => !replacing.some((old) => old.id === reference.id)),
      ...accepted,
    ]);
    accepted.forEach((reference) => void sendReference(reference.id, reference.file));
  }

  function patchReference(id: string, patch: Partial<ReferenceImage>) {
    setReferences((current) =>
      current.map((reference) => (reference.id === id ? { ...reference, ...patch } : reference)),
    );
  }

  async function sendReference(id: string, file: File) {
    patchReference(id, { status: 'uploading', error: null });
    try {
      const uploaded = await uploadReference(file);
      patchReference(id, { status: 'ready', referenceId: uploaded.id });
    } catch (error) {
      const message = getErrorMessage(error);
      patchReference(id, { status: 'failed', error: message });
      toast.error(`${file.name}: ${message}`);
    }
  }

  function retryReference(id: string) {
    const reference = references.find((item) => item.id === id);
    if (reference) void sendReference(reference.id, reference.file);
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
      const scenarioPrompt =
        !prompt.trim() && source
          ? ((await demoScenarioFor(source.originalFilename))?.prompt ?? null)
          : null;
      const result = await requestPromptIdea(
        { mode, prompt, source, recent: recentIdeas.current, directionId, scenarioPrompt },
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

  /** Charge credits and queue a real job (POST /api/jobs). Resolves false if it didn't start. */
  async function startGeneration(input: GenerationInput): Promise<boolean> {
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

    // Style first: the backend addresses references as @Image1… in payload order.
    const references = input.references
      .filter((reference): reference is { referenceId: string; kind: ReferenceKind } =>
        Boolean(reference.referenceId),
      )
      .sort((a, b) => Number(b.kind === 'style') - Number(a.kind === 'style'));

    setIsGenerating(true);
    try {
      const job = await createJob({
        videoId: input.video.id,
        mode: input.mode,
        model: input.model,
        prompt: input.prompt,
        settings: input.settings,
        references,
      });
      spend(price);
      setGenerations((current) => [toGeneration(job, input.video), ...current]);
      toast.success('Queued — your variations are on the way');
      return true;
    } catch (error) {
      const message =
        error instanceof ApiError && error.status === 409
          ? 'Your video isn’t ready yet — wait for it to finish processing.'
          : getErrorMessage(error);
      toast.error(message);
      return false;
    } finally {
      setIsGenerating(false);
    }
  }

  // Keep a ref for the poller so the interval isn't rebuilt on every update.
  useEffect(() => {
    generationsRef.current = generations;
  }, [generations]);

  const activeJobIds = generations
    .filter((generation) => isActive(generation.status))
    .map((generation) => generation.id)
    .join(',');

  // Poll running jobs until they finish; announce the outcome once.
  useEffect(() => {
    if (!activeJobIds) return;
    let cancelled = false;

    const timer = window.setInterval(async () => {
      const ids = activeJobIds.split(',');
      const results = await Promise.allSettled(ids.map((id) => getJob(id)));
      if (cancelled) return;

      const updates = new Map<string, Generation>();
      ids.forEach((id, index) => {
        const result = results[index];
        const existing = generationsRef.current.find((generation) => generation.id === id);
        if (result.status === 'fulfilled' && existing) {
          updates.set(id, toGeneration(result.value, existing.video));
        }
      });
      if (updates.size === 0) return;

      // Announce finished jobs once — outside the state updater (StrictMode runs updaters twice).
      for (const [id, next] of updates) {
        const previous = generationsRef.current.find((generation) => generation.id === id);
        if (!previous || !isActive(previous.status) || isActive(next.status)) continue;
        const failed = next.variations.filter((variation) => variation.status === 'failed').length;
        if (next.status === 'failed') {
          toast.error(next.error ?? 'Generation failed. Try “More like this” to retry.');
        } else if (failed > 0) {
          toast.warning(`Ready — ${failed} of ${next.variations.length} variations failed`);
        } else {
          toast.success('Your variations are ready');
        }
      }

      setGenerations((current) =>
        current.map((generation) => updates.get(generation.id) ?? generation),
      );
    }, JOB_POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeJobIds]);

  // Load recent jobs from the server so the board survives a reload.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { items } = await listJobs({ limit: 20 });
        const videos = new Map<string, Video | null>();
        await Promise.all(
          [...new Set(items.map((job) => job.videoId))].map(async (videoId) => {
            videos.set(videoId, await getVideo(videoId).catch(() => null));
          }),
        );
        if (cancelled) return;
        const loaded = items.flatMap((job) => {
          const video = videos.get(job.videoId);
          return video ? [toGeneration(job, video)] : [];
        });
        setGenerations((current) => {
          const known = new Set(current.map((generation) => generation.id));
          return [...current, ...loaded.filter((generation) => !known.has(generation.id))];
        });
      } catch {
        // Backend offline: the board just starts empty.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function generate() {
    const trimmed = prompt.trim();
    if (!source || !trimmed || isGenerating) return;

    if (isSourcePreparing) {
      toast('Your video is still being prepared');
      return;
    }

    if (referencesUploading) {
      toast('Reference images are still uploading');
      return;
    }

    if (referenceIssue) {
      toast.error(referenceIssue);
      return;
    }

    if (sourceIssue) {
      toast.error(sourceIssue);
      return;
    }

    void startGeneration({
      video: source,
      mode,
      prompt: trimmed,
      model,
      settings,
      references: references.map(({ referenceId, kind }) => ({ referenceId, kind })),
    });
  }

  /** Stops a running generation; variations that already finished stay on the board. */
  async function stopGeneration(generation: Generation) {
    try {
      const job = await cancelJob(generation.id);
      setGenerations((current) =>
        current.map((item) => (item.id === job.id ? toGeneration(job, item.video) : item)),
      );
      toast('Generation stopped');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  /** Re-run a result with the same prompt, references and settings, and a fresh seed. */
  async function moreLikeThis(generation: Generation): Promise<boolean> {
    if (isGenerating) {
      toast('Wait a moment — the last request is still being sent');
      return false;
    }

    const nextSettings = { ...generation.settings, seed: randomSeed() };
    const started = await startGeneration({
      video: generation.video,
      mode: generation.mode,
      prompt: generation.prompt,
      model: generation.model,
      settings: nextSettings,
      references: generation.references,
    });

    if (started) {
      // Mirror the run in the composer so the user can tweak and go again.
      setSource(generation.video);
      setPrompt(generation.prompt);
      setMode(generation.mode);
      setModel(generation.model);
      setSettings(nextSettings);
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
    retryReference,
    setReferenceKind,
    referencesUploading,
    referenceIssue,
    setPrompt: editPrompt,
    setMode,
    setModel,
    setSettings,
    applyTemplate,
    inspire,
    generate,
    moreLikeThis,
    stopGeneration,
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
