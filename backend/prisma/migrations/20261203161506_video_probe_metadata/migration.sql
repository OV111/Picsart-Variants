-- AlterTable
ALTER TABLE "Video" ADD COLUMN     "fps" DOUBLE PRECISION,
ADD COLUMN     "hasAudio" BOOLEAN,
ADD COLUMN     "videoCodec" TEXT;
