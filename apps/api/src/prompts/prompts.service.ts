// PrismaClient must be a real import, not `import type`: NestJS injects it.
import { PrismaClient } from '@credy/db';
import {
  BUILT_IN_PROMPT_VERSION,
  type PromptVersion,
} from '@credy/schemas';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DEFAULT_SYSTEM_PROMPT } from '../chat/system-prompt.js';

/** The one prompt there is. The table can hold more, by name. */
export const ASSISTANT_PROMPT = 'assistant';

/** The instructions to use for a reply, and which version they are. */
export interface LivePrompt {
  version: number;
  content: string;
}

const BUILT_IN: LivePrompt = {
  version: BUILT_IN_PROMPT_VERSION,
  content: DEFAULT_SYSTEM_PROMPT,
};

/**
 * Versions of the assistant's instructions. A version is never changed
 * after it is saved: an edit is a new version, and going back is making
 * an older one live again.
 */
@Injectable()
export class PromptsService {
  private readonly logger = new Logger(PromptsService.name);

  constructor(private readonly db: PrismaClient) {}

  /**
   * What the assistant should use right now. Never throws: if no version
   * is live, or the database cannot be read, it is the built-in prompt.
   */
  async live(): Promise<LivePrompt> {
    try {
      const row = await this.db.prompt.findFirst({
        where: { name: ASSISTANT_PROMPT, isLive: true },
        select: { version: true, content: true },
      });
      return row ?? BUILT_IN;
    } catch (error) {
      this.logger.error('Could not read the live prompt', error);
      return BUILT_IN;
    }
  }

  /** Every version, newest first, ending with the built-in one. */
  async list(): Promise<PromptVersion[]> {
    const rows = await this.db.prompt.findMany({
      where: { name: ASSISTANT_PROMPT },
      orderBy: { version: 'desc' },
      include: { createdBy: { select: { name: true } } },
    });
    // How many replies each version has answered, from the traces.
    const groups = await this.db.trace.groupBy({
      by: ['promptVersion'],
      _count: { _all: true },
    });
    const replies = (version: number) =>
      groups.find((group) => group.promptVersion === version)?._count._all ??
      0;
    return [
      ...rows.map((row) => ({
        version: row.version,
        content: row.content,
        note: row.note,
        isLive: row.isLive,
        createdByName: row.createdBy?.name ?? null,
        createdAt: row.createdAt.toISOString(),
        replies: replies(row.version),
      })),
      {
        version: BUILT_IN_PROMPT_VERSION,
        content: DEFAULT_SYSTEM_PROMPT,
        note: 'Built in. Used when no saved version is live.',
        isLive: !rows.some((row) => row.isLive),
        createdByName: null,
        createdAt: null,
        replies: replies(BUILT_IN_PROMPT_VERSION),
      },
    ];
  }

  /** Saves `content` as the next version, and makes it live if asked. */
  async create(
    userId: string,
    input: { content: string; note?: string; makeLive: boolean }
  ): Promise<PromptVersion[]> {
    await this.db.$transaction(async (tx) => {
      const latest = await tx.prompt.findFirst({
        where: { name: ASSISTANT_PROMPT },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      if (input.makeLive) {
        await tx.prompt.updateMany({
          where: { name: ASSISTANT_PROMPT, isLive: true },
          data: { isLive: false },
        });
      }
      // Two admins saving at the same moment would both pick the same
      // number; the unique index on (name, version) refuses the second.
      await tx.prompt.create({
        data: {
          name: ASSISTANT_PROMPT,
          version: (latest?.version ?? BUILT_IN_PROMPT_VERSION) + 1,
          content: input.content,
          note: input.note || null,
          isLive: input.makeLive,
          createdById: userId,
        },
      });
    });
    return this.list();
  }

  /** Switches the assistant to `version`; 0 is the built-in prompt. */
  async setLive(version: number): Promise<PromptVersion[]> {
    await this.db.$transaction(async (tx) => {
      if (version !== BUILT_IN_PROMPT_VERSION) {
        const target = await tx.prompt.findUnique({
          where: { name_version: { name: ASSISTANT_PROMPT, version } },
          select: { id: true },
        });
        if (!target) throw new NotFoundException('Prompt version not found');
      }
      await tx.prompt.updateMany({
        where: { name: ASSISTANT_PROMPT, isLive: true },
        data: { isLive: false },
      });
      if (version !== BUILT_IN_PROMPT_VERSION) {
        await tx.prompt.update({
          where: { name_version: { name: ASSISTANT_PROMPT, version } },
          data: { isLive: true },
        });
      }
    });
    return this.list();
  }
}
