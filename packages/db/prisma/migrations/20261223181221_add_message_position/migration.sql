-- DropIndex
DROP INDEX "chat_message_conversationId_createdAt_idx";

-- AlterTable
ALTER TABLE "chat_message" ADD COLUMN     "position" SERIAL NOT NULL;

-- CreateIndex
CREATE INDEX "chat_message_conversationId_position_idx" ON "chat_message"("conversationId", "position");
