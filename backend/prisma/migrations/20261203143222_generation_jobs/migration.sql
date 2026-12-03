/*
  Warnings:

  - Added the required column `mode` to the `Job` table without a default value. This is not possible if the table is not empty.
  - Added the required column `model` to the `Job` table without a default value. This is not possible if the table is not empty.
  - Added the required column `settings` to the `Job` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "GenerationMode" AS ENUM ('MOTION_TRANSFER', 'OBJECT_SWAP');

-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "mode" "GenerationMode" NOT NULL,
ADD COLUMN     "model" TEXT NOT NULL,
ADD COLUMN     "progress" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "settings" JSONB NOT NULL,
ALTER COLUMN "transformationType" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Variation" ADD COLUMN     "submittedAt" TIMESTAMP(3);
