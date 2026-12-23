-- AlterTable
ALTER TABLE "chat_message" ADD COLUMN     "toolCalls" JSONB NOT NULL DEFAULT '[]';
