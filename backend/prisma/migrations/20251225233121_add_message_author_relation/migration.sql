/*
  Warnings:

  - Made the column `maxUses` on table `channel_invites` required. This step will fail if there are existing NULL values in that column.

*/
-- DropIndex
DROP INDEX "Message_channelId_idx";

-- DropIndex
DROP INDEX "attachments_messageId_idx";

-- AlterTable
ALTER TABLE "channel_invites" ALTER COLUMN "maxUses" SET NOT NULL;
