-- AlterTable
ALTER TABLE "trace" ADD COLUMN     "promptVersion" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "prompt" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "note" TEXT,
    "isLive" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prompt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "prompt_name_version_key" ON "prompt"("name", "version");

-- AddForeignKey
ALTER TABLE "prompt" ADD CONSTRAINT "prompt_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
