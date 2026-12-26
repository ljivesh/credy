// PrismaClient must be a real import, not `import type`: NestJS reads the
// constructor's parameter types at runtime to inject dependencies.
import { type Lender as LenderRow, PrismaClient, toLender } from '@credy/db';
import type { AdminLender, Lender, SaveLender } from '@credy/schemas';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

/** Prisma's error code for a broken unique constraint (here: the name). */
const UNIQUE_VIOLATION = 'P2002';

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === UNIQUE_VIOLATION
  );
}

function toAdminLender(row: LenderRow): AdminLender {
  return {
    ...toLender(row),
    active: row.active,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Whether saving `next` over `row` would change anything. */
function isSame(row: LenderRow, next: SaveLender): boolean {
  const { id: _id, ...rules } = toLender(row);
  const current: SaveLender = { ...rules, active: row.active };
  return (Object.keys(current) as (keyof SaveLender)[]).every(
    (key) => current[key] === next[key]
  );
}

@Injectable()
export class LendersService {
  constructor(private readonly db: PrismaClient) {}

  /** The lenders new calculations use, sorted by name. */
  async listActive(): Promise<Lender[]> {
    const rows = await this.db.lender.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
    });
    return rows.map(toLender);
  }

  /** Every lender, inactive ones too, sorted by name. */
  async listAll(): Promise<AdminLender[]> {
    const rows = await this.db.lender.findMany({ orderBy: { name: 'asc' } });
    return rows.map(toAdminLender);
  }

  async create(data: SaveLender): Promise<AdminLender> {
    try {
      return toAdminLender(await this.db.lender.create({ data }));
    } catch (error) {
      throw nameTaken(error, data.name);
    }
  }

  /** Replaces a lender's rules. Saved scenarios then show as out of date. */
  async update(id: string, data: SaveLender): Promise<AdminLender> {
    const row = await this.db.lender.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Lender not found');

    // Saving without a change must not touch `updatedAt`: that would mark
    // every saved scenario as out of date for nothing.
    if (isSame(row, data)) return toAdminLender(row);

    if (row.active && !data.active) {
      const others = await this.db.lender.count({
        where: { active: true, id: { not: id } },
      });
      if (others === 0) {
        throw new ConflictException(
          'At least one lender must stay active. Activate another lender first.'
        );
      }
    }

    try {
      return toAdminLender(
        await this.db.lender.update({ where: { id }, data })
      );
    } catch (error) {
      throw nameTaken(error, data.name);
    }
  }
}

/** A 409 when the name is already used; any other error unchanged. */
function nameTaken(error: unknown, name: string): unknown {
  return isUniqueViolation(error)
    ? new ConflictException(`A lender named "${name}" already exists.`)
    : error;
}
