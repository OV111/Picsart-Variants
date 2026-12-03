-- AlterTable
ALTER TABLE "Video" ADD COLUMN     "frameUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "posterUrl" TEXT;
