import { Module } from '@nestjs/common';
import { FfmpegService } from './ffmpeg.service.js';
import { FrameExtractorService } from './frame-extractor.service.js';
import { VideoNormalizerService } from './video-normalizer.service.js';
import { VideoProbeService } from './video-probe.service.js';

@Module({
  providers: [
    FfmpegService,
    VideoProbeService,
    VideoNormalizerService,
    FrameExtractorService,
  ],
  exports: [VideoProbeService, VideoNormalizerService, FrameExtractorService],
})
export class MediaModule {}
