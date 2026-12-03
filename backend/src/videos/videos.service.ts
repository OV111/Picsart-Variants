import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  STORAGE_SERVICE,
  type StorageService,
} from '../storage/storage.service.js';
import { VideoProbeService } from './video-probe.service.js';

@Injectable()
export class VideosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly probe: VideoProbeService,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
  ) {}

  async upload(file: Express.Multer.File | undefined) {
    if (!file) {
      throw new BadRequestException(
        'A video file is required (multipart form field "file").',
      );
    }

    if (!file.buffer?.length) {
      throw new BadRequestException('The uploaded file is empty.');
    }

    const metadata = await this.probe.probe(file.buffer, file.originalname);
    const stored = await this.storage.uploadVideo(file.buffer, {
      filename: file.originalname,
      mimeType: file.mimetype,
    });

    return this.prisma.video.create({
      data: {
        originalFilename: file.originalname,
        cloudinaryPublicId: stored.publicId,
        url: stored.url,
        thumbnailUrl: stored.thumbnailUrl,
        durationSeconds: metadata.durationSeconds,
        width: metadata.width,
        height: metadata.height,
        sizeBytes: metadata.sizeBytes ?? file.size,
        mimeType: file.mimetype,
      },
    });
  }

  findAll() {
    return this.prisma.video.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async findOne(id: string) {
    const video = await this.prisma.video.findUnique({ where: { id } });

    if (!video) {
      throw new NotFoundException(`Video ${id} not found`);
    }

    return video;
  }
}
