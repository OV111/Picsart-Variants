-- AlterTable
ALTER TABLE "Variation" ADD COLUMN     "attempt" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "prompt" TEXT,
ADD COLUMN     "reference" JSONB,
ADD COLUMN     "style" TEXT,
ADD COLUMN     "styleIntensity" TEXT;
