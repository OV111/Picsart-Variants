import { Module } from '@nestjs/common';

import { FfmpegService } from './ffmpeg/ffmpeg.service.js';
import { FrameExtractorService } from './frames/frame-extractor.service.js';
import { VideoNormalizerService } from './normalization/video-normalizer.service.js';
import { VideoProbeService } from './probe/video-probe.service.js';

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
