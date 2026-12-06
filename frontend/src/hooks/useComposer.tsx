import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import useCredits from '@/hooks/useCredits';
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
import { readImageSize, readVideoMeta } from '@/lib/video-file';
import {
  loadLibrary,
  MAX_LIBRARY_ITEMS,
  storeLibrary,
} from '@/lib/reference-library';
import { columnOf, resolveCells, toggleCell } from '@/lib/variation-grid';
import useStyleChoice from '@/components/composer/useStyleChoice';
import type {
  ComposerSettings,
  ElementKind,
  Generation,
  GenerationInput,
  JobObjectPick,
  ReferenceImage,
  ObjectPick,
  ReferenceKind,
  StudioMode,
  VariationStyle,
  Video, PendingTrim, GridAxisItem, LocalVideoMeta, SavedReference, FeaturedCase, Template } from '@/lib/types';
import { videoGenerationSeconds } from '@/lib/types';

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
const STATUS_POLL_MS = 2000;
const JOB_POLL_MS = 2500;
const MAX_VARIATIONS = Math.max(...VARIATION_COUNTS);
const MAX_OBJECT_PICKS = 4;

/** Blob previews are ours to free; library images are plain server URLs. */
const releasePreview = (reference: ReferenceImage) => {
  if (reference.file) URL.revokeObjectURL(reference.previewUrl);
};

export const DEFAULT_SETTINGS: ComposerSettings = {
  resolution: '1080p',
  aspect: '16:9',
  duration: '5s',
  variations: 4,
  seed: null,
  keepAudio: true,
};

const useComposerState = () => {
  const { remaining, spend } = useCredits();
  const [source, setSource] = useState<Video | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [pendingTrim, setPendingTrim] = useState<PendingTrim | null>(null);
  const [sourceFile, setSourceFile] = useState<
    { videoId: string; file: File; meta: LocalVideoMeta } | null
  >(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [references, setReferences] = useState<ReferenceImage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState<StudioMode>('motion');
  const [model, setModel] = useState(DEFAULT_MODEL_ID);
  const [settings, setSettings] = useState<ComposerSettings>(DEFAULT_SETTINGS);
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [generationsLoaded, setGenerationsLoaded] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isInspiring, setIsInspiring] = useState(false);
  // Tied to the clip they were made on, so a new source starts clean without an effect.
  const [picksState, setPicksState] = useState<{ videoId: string; picks: ObjectPick[] } | null>(
    null,
  );
  const [library, setLibrary] = useState<SavedReference[]>(loadLibrary);
  const [creditLimit, setCreditLimit] = useState<number | null>(null);
  const [pickedCells, setPickedCells] = useState<string[] | null>(null);
  const [sourceCue, setSourceCue] = useState(0);
  const styleChoice = useStyleChoice();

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

  const elementReferences = references.filter((reference) => reference.kind !== 'style');
  const gridRows: GridAxisItem[] = elementReferences.length
    ? elementReferences.map((reference, index) => ({ key: reference.id, label: `Ref ${index + 1}` }))
    : [{ key: 'none', label: 'No reference' }];
  const gridColumns: GridAxisItem[] = styleChoice.presets.length
    ? styleChoice.presets.map((preset) => ({ key: preset.id, label: preset.name }))
    : [{ key: 'prompt', label: 'Prompt only' }];
  // A single row and column has nothing to combine: the plain ×1–4 count applies.
  const isGrid = gridRows.length * gridColumns.length > 1;
  const gridCells = isGrid ? resolveCells(pickedCells, gridRows, gridColumns, MAX_VARIATIONS) : [];
  // Each variation runs in its own column's style; with a single style, every variation shares it.
  const variationStyles: VariationStyle[] | null = styleChoice.presets.length
    ? (isGrid
        ? gridCells.map(columnOf)
        : Array.from({ length: settings.variations }, () => styleChoice.presets[0].id)
      ).map((style) => ({ style, styleIntensity: styleChoice.intensity }))
    : null;
  const variationCount = variationStyles?.length ?? (isGrid ? gridCells.length : settings.variations);

  const estimate = estimateCost({
    model: modelOption,
    duration: settings.duration,
    resolution: settings.resolution,
    variations: variationCount,
    sourceSeconds: source ? videoGenerationSeconds(source) : null,
  });
  const cost = estimate.credits;
  const costIssue =
    creditLimit !== null && cost > creditLimit
      ? // The cost is shown right beside this message; a non-breaking hyphen keeps "10-credit" whole.
        `Over your ${creditLimit}‑credit limit.`
      : cost > remaining
        ? `Not enough credits — ${remaining} left.`
        : null;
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

  const sourceId = source?.id;
  useEffect(() => {
    if (!sourceId || !isSourcePreparing) return;
    let cancelled = false;

    const timer = window.setInterval(async () => {
      try {
        const latest = await getVideo(sourceId);
        if (cancelled) return;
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
      referencesRef.current.forEach(releasePreview);
    };
  }, []);

  const uploadSource = async (file: File) => {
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

    await sendUpload(file, meta);
  };

  const canEditTrim = Boolean(source && sourceFile?.videoId === source.id);

  const editTrim = () => {
    if (!source || !sourceFile || sourceFile.videoId !== source.id) return;
    setPendingTrim({
      file: sourceFile.file,
      meta: sourceFile.meta,
      startSeconds: source.trimStartSeconds ?? 0,
      lengthSeconds: source.processedDurationSeconds ?? null,
    });
  };

  const confirmTrim = async (trimStartSeconds: number, trimLengthSeconds: number) => {
    const pending = pendingTrim;
    if (!pending) return;
    setPendingTrim(null);
    setIsUploading(true);
    setUploadProgress(0);
    await sendUpload(pending.file, pending.meta, { trimStartSeconds, trimLengthSeconds });
  };

  const cancelTrim = () => {
    setPendingTrim(null);
  };

  const sendUpload = async (
    file: File,
    meta: LocalVideoMeta | null,
    trim: { trimStartSeconds: number; trimLengthSeconds: number } | null = null,
  ) => {
    try {
      const video = await uploadVideo(file, setUploadProgress, trim ?? {});
      setSource(video);
      setSourceFile(meta ? { videoId: video.id, file, meta } : null);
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
  };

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

  const selectSource = (video: Video) => {
    setSource(video);
  };

  const removeSource = () => {
    setSource(null);
  };

  const addReferences = async (files: File[], kind?: ReferenceKind) => {
    const isStyle = kind === 'style';
    const replacing = isStyle ? references.filter((reference) => reference.kind === 'style') : [];
    const room = isStyle
      ? Math.min(MAX_STYLE_IMAGES, maxReferences - (references.length - replacing.length))
      : maxReferences - references.length;
    if (room <= 0) {
      toast.error(`${modelOption.label} takes up to ${maxReferences} reference images in total.`);
      return;
    }

    const accepted: (ReferenceImage & { file: File })[] = [];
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
        url: null,
        error: null,
      });
    }

    if (!accepted.length) return;
    replacing.forEach(releasePreview);
    setReferences((current) => [
      ...current.filter((reference) => !replacing.some((old) => old.id === reference.id)),
      ...accepted,
    ]);
    accepted.forEach((reference) => void sendReference(reference.id, reference.file));
  };

  const patchReference = (id: string, patch: Partial<ReferenceImage>) => {
    setReferences((current) =>
      current.map((reference) => (reference.id === id ? { ...reference, ...patch } : reference)),
    );
  };

  const sendReference = async (id: string, file: File) => {
    patchReference(id, { status: 'uploading', error: null });
    try {
      const uploaded = await uploadReference(file);
      patchReference(id, { status: 'ready', referenceId: uploaded.id, url: uploaded.url });
    } catch (error) {
      const message = getErrorMessage(error);
      patchReference(id, { status: 'failed', error: message });
      toast.error(`${file.name}: ${message}`);
    }
  };

  const retryReference = (id: string) => {
    const reference = references.find((item) => item.id === id);
    if (reference?.file) void sendReference(reference.id, reference.file);
  };

  const setReferenceKind = (id: string, kind: ReferenceKind) => {
    setReferences((current) =>
      current.map((reference) => (reference.id === id ? { ...reference, kind } : reference)),
    );
  };

  const removeReference = (id: string) => {
    setReferences((current) => {
      const target = current.find((reference) => reference.id === id);
      if (target) releasePreview(target);
      return current.filter((reference) => reference.id !== id);
    });
  };

  /**
   * Object swap keeps the scene as it is, so it takes no style. Switching to it drops the
   * picked styles and the style image, so nothing hidden is sent along with the swap.
   */
  const changeMode = (next: StudioMode) => {
    setMode(next);
    if (next !== 'object') return;
    styleChoice.clear();
    for (const reference of referencesRef.current) {
      if (reference.kind === 'style') removeReference(reference.id);
    }
  };

  const addLibraryReference = (saved: SavedReference) => {
    if (references.some((reference) => reference.referenceId === saved.referenceId)) {
      toast(`${saved.name} is already in this run`);
      return;
    }
    if (references.length >= maxReferences) {
      toast.error(`${modelOption.label} takes up to ${maxReferences} reference images in total.`);
      return;
    }
    setReferences((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        file: null,
        previewUrl: saved.url,
        url: saved.url,
        kind: saved.kind,
        status: 'ready',
        referenceId: saved.referenceId,
        error: null,
      },
    ]);
  };

  const updateLibrary = (next: SavedReference[]) => {
    setLibrary(next);
    if (!storeLibrary(next)) toast.error('This browser would not save the library.');
  };

  const saveToLibrary = (id: string, name: string) => {
    const reference = references.find((item) => item.id === id);
    if (!reference?.referenceId || !reference.url || reference.kind === 'style') return;
    const kind: ElementKind = reference.kind;
    const entry: SavedReference = {
      id: crypto.randomUUID(),
      referenceId: reference.referenceId,
      url: reference.url,
      name: name.trim() || 'Untitled',
      kind,
      savedAt: new Date().toISOString(),
    };
    // Saving the same image again renames it instead of adding a duplicate.
    const others = library.filter((item) => item.referenceId !== entry.referenceId);
    if (others.length >= MAX_LIBRARY_ITEMS) {
      toast.error(`The library holds up to ${MAX_LIBRARY_ITEMS} items — remove one first.`);
      return;
    }
    updateLibrary([entry, ...others]);
    toast.success(`Saved “${entry.name}” to your library`);
  };

  const removeFromLibrary = (id: string) => {
    updateLibrary(library.filter((item) => item.id !== id));
  };

  const sourceKey = source?.id ?? null;

  // A pick whose reference was removed falls back to "no reference".
  const objectPicks: ObjectPick[] =
    picksState && picksState.videoId === sourceKey
      ? picksState.picks.map((pick) =>
          pick.referenceId && !elementReferences.some((item) => item.id === pick.referenceId)
            ? { ...pick, referenceId: null }
            : pick,
        )
      : [];

  const writePicks = (picks: ObjectPick[]) => {
    if (sourceKey) setPicksState({ videoId: sourceKey, picks });
  };

  const addObjectPick = (x: number, y: number) => {
    if (objectPicks.length >= MAX_OBJECT_PICKS) {
      toast(`Up to ${MAX_OBJECT_PICKS} objects per run`);
      return;
    }
    // Each new pick takes the next reference nobody has claimed yet.
    const claimed = new Set(objectPicks.map((pick) => pick.referenceId));
    const free = elementReferences.find((reference) => !claimed.has(reference.id));
    writePicks([
      ...objectPicks,
      { id: crypto.randomUUID(), x, y, label: '', referenceId: free?.id ?? null },
    ]);
  };

  const updateObjectPick = (id: string, patch: Partial<Pick<ObjectPick, 'label' | 'referenceId'>>) => {
    writePicks(objectPicks.map((pick) => (pick.id === id ? { ...pick, ...patch } : pick)));
  };

  const removeObjectPick = (id: string) => {
    writePicks(objectPicks.filter((pick) => pick.id !== id));
  };

  /** The payload names references by backend id; the pick holds the tile's local id. */
  const toJobObjectPick = ({ x, y, label, referenceId }: ObjectPick): JobObjectPick => {
    const reference = elementReferences.find((item) => item.id === referenceId);
    return { x, y, label: label.trim(), referenceId: reference?.referenceId ?? null };
  };

  const toggleGridCell = (cell: string) => {
    setPickedCells(toggleCell(gridCells, cell, MAX_VARIATIONS));
  };

  const applyTemplate = (template: Pick<Template, 'prompt' | 'mode'>) => {
    setPrompt(template.prompt);
    changeMode(template.mode);
    // Focus after the page that holds the composer has rendered.
    window.setTimeout(() => promptRef.current?.focus(), 0);
  };

  /**
   * Set up the composer like a featured case: its mode, model and prompt. Output format is left
   * alone on purpose: it follows the user's own clip, not the example's.
   */
  const recreate = (featured: FeaturedCase) => {
    stopTyping();
    setPrompt(featured.prompt);
    changeMode(featured.mode);
    setModel(featured.model);
    // The case was made without preset styles; a leftover pick would quietly change the result.
    styleChoice.clear();
    if (source) {
      toast.success('Setup loaded — ready to generate');
      window.setTimeout(() => promptRef.current?.focus(), 0);
    } else {
      toast('Setup loaded — add your clip');
      setSourceCue((cue) => cue + 1);
    }
  };

  const stopTyping = () => {
    if (typingTimer.current !== null) {
      window.clearInterval(typingTimer.current);
      typingTimer.current = null;
    }
  };

  const typeIn = (text: string) => {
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
  };

  const inspire = async (directionId?: string) => {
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
  };

  const editPrompt = (value: string) => {
    stopTyping();
    setPrompt(value);
  };

  const startGeneration = async (input: GenerationInput): Promise<boolean> => {
    const price = estimateCost({
      model: getModel(input.model),
      duration: input.settings.duration,
      resolution: input.settings.resolution,
      variations: input.variations?.length ?? input.settings.variations,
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
        variations: input.variations,
        objectPicks: input.objectPicks,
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
  };

  // Keep a ref for the poller so the interval isn't rebuilt on every update.
  useEffect(() => {
    generationsRef.current = generations;
  }, [generations]);

  const activeJobIds = generations
    .filter((generation) => isActive(generation.status))
    .map((generation) => generation.id)
    .join(',');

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
      if (!cancelled) setGenerationsLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const generate = () => {
    const trimmed = prompt.trim();
    // A picked style is direction enough: the prompt becomes optional.
    if (!source || (!trimmed && !variationStyles) || isGenerating) return;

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

    if (costIssue) {
      toast.error(costIssue);
      return;
    }

    void startGeneration({
      video: source,
      mode,
      prompt: trimmed,
      model,
      settings: { ...settings, variations: variationCount },
      references: references.map(({ referenceId, kind }) => ({ referenceId, kind })),
      variations: variationStyles ?? undefined,
      objectPicks: mode === 'object' ? objectPicks.map(toJobObjectPick) : [],
    });
  };

  const stopGeneration = async (generation: Generation) => {
    try {
      const job = await cancelJob(generation.id);
      setGenerations((current) =>
        current.map((item) => (item.id === job.id ? toGeneration(job, item.video) : item)),
      );
      toast('Generation stopped');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const moreLikeThis = async (generation: Generation): Promise<boolean> => {
    if (isGenerating) {
      toast('Wait a moment — the last request is still being sent');
      return false;
    }

    const nextSettings = { ...generation.settings, seed: randomSeed() };
    // Style-only runs have no shared prompt, so each variation's style must come along.
    const styled = generation.variations.some((variation) => variation.style);
    const started = await startGeneration({
      video: generation.video,
      mode: generation.mode,
      prompt: generation.prompt,
      model: generation.model,
      settings: nextSettings,
      references: generation.references,
      objectPicks: generation.objectPicks,
      variations: styled
        ? generation.variations.map(({ style, styleIntensity }) => ({
            style,
            styleIntensity: styleIntensity ?? 'strong',
          }))
        : undefined,
    });

    if (started) {
      setSource(generation.video);
      setPrompt(generation.prompt);
      changeMode(generation.mode);
      setModel(generation.model);
      setSettings(nextSettings);
    }
    return started;
  };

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
    costIssue,
    creditLimit,
    setCreditLimit,
    styleChoice,
    gridRows,
    gridColumns,
    isGrid,
    gridCells,
    toggleGridCell,
    variationCount,
    objectPicks,
    addObjectPick,
    updateObjectPick,
    removeObjectPick,
    library,
    addLibraryReference,
    saveToLibrary,
    removeFromLibrary,
    sourceIssue,
    sourceNotice,
    isSourcePreparing,
    pendingTrim,
    canEditTrim,
    editTrim,
    confirmTrim,
    cancelTrim,
    maxReferences,
    generations,
    generationsLoaded,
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
    setMode: changeMode,
    setModel,
    setSettings,
    applyTemplate,
    recreate,
    sourceCue,
    inspire,
    generate,
    moreLikeThis,
    stopGeneration,
  };
};

export type ComposerValue = ReturnType<typeof useComposerState>;

const ComposerContext = createContext<ComposerValue | null>(null);

/** Composer state lives above the pages so Library/Explore can feed the Create page. */
export const ComposerProvider = ({ children }: { children: ReactNode }) => {
  const value = useComposerState();
  return (
    <ComposerContext.Provider value={value}>{children}</ComposerContext.Provider>
  );
};

const useComposer = () => {
  const value = useContext(ComposerContext);
  if (!value) {
    throw new Error('useComposer must be used inside ComposerProvider');
  }
  return value;
};

const describeWindow = (video: Video | null, model: ReturnType<typeof getModel>): string | null => {
  if (!video) return null;
  const total = video.durationSeconds;
  const start = video.trimStartSeconds ?? 0;
  const kept = video.processedDurationSeconds;
  if (total && kept && (start > 0 || total > kept + 0.05)) {
    const round = (value: number) => Math.round(value * 10) / 10;
    return `Using ${round(start)}–${round(start + kept)}s of ${round(total)}s.`;
  }
  return sourceLengthNotice(model, total);
};

export default useComposer;
