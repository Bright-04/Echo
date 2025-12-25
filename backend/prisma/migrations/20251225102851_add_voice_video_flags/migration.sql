-- AlterTable
ALTER TABLE "Channel" ADD COLUMN     "videoEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "voiceEnabled" BOOLEAN NOT NULL DEFAULT false;
