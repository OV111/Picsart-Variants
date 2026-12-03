import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  createJob,
  getErrorMessage,
  getJob,
  listVideos,
  uploadVideo,
} from '@/lib/api';
import {
  createMockJob,
  isMockGenerationEnabled,
  mockVariantUrl,
} from '@/lib/mock';
import type { CreateJobInput, Job, Video } from '@/lib/types';

export type StudioStep = 'upload' | 'configure' | 'generating' | 'results';

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

export function useStudio() {
  const [video, setVideo] = useState<Video | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [step, setStep] = useState<StudioStep>('upload');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentVideos, setRecentVideos] = useState<Video[]>([]);
  const [isLoadingRecent, setIsLoadingRecent] = useState(true);
  const [dismissedJobId, setDismissedJobId] = useState<string | null>(null);

  const mock = isMockGenerationEnabled();
  const mockVideoRef = useRef<Video | null>(null);

  const refreshRecent = useCallback(async () => {
    setIsLoadingRecent(true);
    try {
      setRecentVideos(await listVideos());
    } catch {
      // The backend may not be running yet; recent uploads are optional.
    } finally {
      setIsLoadingRecent(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    listVideos()
      .then((videos) => {
        if (!cancelled) setRecentVideos(videos);
      })
      .catch(() => {
        // The backend may not be running yet; recent uploads are optional.
      })
      .finally(() => {
        if (!cancelled) setIsLoadingRecent(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const uploadFile = useCallback(
    async (file: File) => {
      setError(null);

      if (!file.type.startsWith('video/')) {
        setError('Please choose a video file (MP4, MOV, or WebM).');
        return;
      }

      if (file.size > MAX_UPLOAD_BYTES) {
        setError('That video is larger than 100 MB. Try a shorter clip.');
        return;
      }

      setIsUploading(true);
      setUploadProgress(0);

      try {
        const uploaded = await uploadVideo(file, setUploadProgress);
        setVideo(uploaded);
        setJob(null);
        setStep('configure');
        toast.success('Video ready', {
          description: uploaded.originalFilename,
        });
        void refreshRecent();
      } catch (uploadError) {
        setError(getErrorMessage(uploadError));
      } finally {
        setIsUploading(false);
      }
    },
    [refreshRecent],
  );

  const selectRecentVideo = useCallback((recent: Video) => {
    setVideo(recent);
    setJob(null);
    setError(null);
    setStep('configure');
  }, []);

  const generate = useCallback(
    async (input: CreateJobInput) => {
      if (!video) return;

      setError(null);
      setIsGenerating(true);

      try {
        const created = mock
          ? createMockJob(video, input)
          : await createJob(input);

        mockVideoRef.current = video;
        setJob(created);
        setStep('generating');

        if (mock) {
          toast.info('Demo generation', {
            description: 'Sample variations will appear in a few seconds.',
          });
        }
      } catch (generateError) {
        setError(getErrorMessage(generateError));
      } finally {
        setIsGenerating(false);
      }
    },
    [mock, video],
  );

  const jobId = job?.id;
  const jobStatus = job?.status;
  const jobError = job?.error;

  // Real backend polling (used once Stage 4 lands).
  useEffect(() => {
    if (mock || !jobId) return;
    if (jobStatus !== 'QUEUED' && jobStatus !== 'PROCESSING') return;

    const interval = window.setInterval(async () => {
      try {
        setJob(await getJob(jobId));
      } catch (pollError) {
        setError(getErrorMessage(pollError));
      }
    }, 2000);

    return () => window.clearInterval(interval);
  }, [mock, jobId, jobStatus]);

  // Demo mode: reveal variations one at a time.
  useEffect(() => {
    if (!mock || jobStatus !== 'PROCESSING') return;

    const source = mockVideoRef.current ?? video;
    if (!source) return;

    const interval = window.setInterval(() => {
      setJob((current) => {
        if (!current || current.status !== 'PROCESSING') return current;

        const now = new Date().toISOString();
        const nextIndex = current.variations.findIndex(
          (variation) => variation.status === 'PENDING',
        );

        if (nextIndex === -1) {
          return {
            ...current,
            status: 'SUCCEEDED',
            completedAt: now,
            updatedAt: now,
          };
        }

        const variations = current.variations.map((variation, index) => {
          if (index !== nextIndex) return variation;
          const url = mockVariantUrl(source.url, index);
          return {
            ...variation,
            status: 'SUCCEEDED' as const,
            url,
            thumbnailUrl: url,
            updatedAt: now,
          };
        });

        const done = variations.every(
          (variation) => variation.status === 'SUCCEEDED',
        );

        return {
          ...current,
          variations,
          status: done ? 'SUCCEEDED' : 'PROCESSING',
          completedAt: done ? now : null,
          updatedAt: now,
        };
      });
    }, 1100);

    return () => window.clearInterval(interval);
  }, [mock, jobId, jobStatus, video]);

  // Announce completion. The results screen itself is derived from job status.
  useEffect(() => {
    if (jobStatus === 'SUCCEEDED') toast.success('Variations ready');
  }, [jobStatus]);

  const reset = useCallback(() => {
    setVideo(null);
    setJob(null);
    setStep('upload');
    setError(null);
    setUploadProgress(0);
    void refreshRecent();
  }, [refreshRecent]);

  const retry = useCallback(() => {
    setError(null);
    setJob(null);
    setStep('configure');
  }, []);

  const clearError = useCallback(() => {
    setError(null);
    if (jobId) setDismissedJobId(jobId);
  }, [jobId]);

  const isFinished = jobStatus === 'SUCCEEDED' || jobStatus === 'FAILED';
  const currentStep: StudioStep = isFinished ? 'results' : step;
  const jobFailure =
    jobStatus === 'FAILED' && dismissedJobId !== jobId
      ? (jobError ?? 'Generation failed. Please try again.')
      : null;
  const displayError = error ?? jobFailure;

  return {
    video,
    job,
    step: currentStep,
    uploadProgress,
    isUploading,
    isGenerating,
    error: displayError,
    recentVideos,
    isLoadingRecent,
    mock,
    uploadFile,
    selectRecentVideo,
    generate,
    reset,
    retry,
    refreshRecent,
    clearError,
  };
}
