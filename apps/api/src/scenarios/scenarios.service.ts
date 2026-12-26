// PrismaClient must be a real import, not `import type`: NestJS injects it.
import { PrismaClient, type Scenario as ScenarioRow } from '@credy/db';
import {
  borrowingPowerSchema,
  clientInputsSchema,
  type SaveScenario,
  type Scenario,
} from '@credy/schemas';
import { Injectable, NotFoundException } from '@nestjs/common';
// CalculatorService must be a real import too, for the same reason.
import { CalculatorService } from '../calculator/calculator.service.js';
import { type LenderStamp, lendersChangedSince } from './lenders-changed.js';

/**
 * Saved scenarios. Every method takes the owner's user id and only ever
 * touches that user's rows; someone else's scenario looks like a missing one.
 */
@Injectable()
export class ScenariosService {
  constructor(
    private readonly db: PrismaClient,
    private readonly calculator: CalculatorService
  ) {}

  /**
   * The user's scenarios, most recently calculated first. Not by updatedAt:
   * renaming a scenario must not move it to the top.
   */
  async list(userId: string): Promise<Scenario[]> {
    const [rows, lenders] = await Promise.all([
      this.db.scenario.findMany({
        where: { userId },
        orderBy: [{ calculatedAt: 'desc' }, { createdAt: 'desc' }],
      }),
      this.lenderStamps(),
    ]);
    return rows.map((row) => toScenario(row, lenders));
  }

  async get(userId: string, id: string): Promise<Scenario> {
    const row = await this.findOwned(userId, id);
    return toScenario(row, await this.lenderStamps());
  }

  /** Calculates the result for the inputs and saves both. */
  async create(userId: string, body: SaveScenario): Promise<Scenario> {
    const calculated = await this.calculate(body);
    const row = await this.db.scenario.create({
      data: { userId, name: body.name, ...calculated },
    });
    return toScenario(row, await this.lenderStamps());
  }

  /** Replaces the name and inputs, and recalculates the result. */
  async update(
    userId: string,
    id: string,
    body: SaveScenario
  ): Promise<Scenario> {
    await this.findOwned(userId, id);
    const calculated = await this.calculate(body);
    const row = await this.db.scenario.update({
      where: { id },
      data: { name: body.name, ...calculated },
    });
    return toScenario(row, await this.lenderStamps());
  }

  /** Changes only the name. The stored result and its date stay as saved. */
  async rename(userId: string, id: string, name: string): Promise<Scenario> {
    await this.findOwned(userId, id);
    const row = await this.db.scenario.update({
      where: { id },
      data: { name },
    });
    return toScenario(row, await this.lenderStamps());
  }

  /** Works the result out again with today's lender rules. */
  async recalculate(userId: string, id: string): Promise<Scenario> {
    const existing = await this.findOwned(userId, id);
    return this.update(userId, id, {
      name: existing.name,
      inputs: clientInputsSchema.parse(existing.inputs),
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    // deleteMany, so the owner check and the delete are one query.
    const { count } = await this.db.scenario.deleteMany({
      where: { id, userId },
    });
    if (count === 0) throw new NotFoundException('Scenario not found');
  }

  private async findOwned(userId: string, id: string): Promise<ScenarioRow> {
    const row = await this.db.scenario.findFirst({ where: { id, userId } });
    if (!row) throw new NotFoundException('Scenario not found');
    return row;
  }

  private async calculate({ inputs }: SaveScenario) {
    // Stamped before calculating: a lender edited while we calculate then
    // counts as changed afterwards, never as already included.
    const calculatedAt = new Date();
    const result = await this.calculator.calculate(inputs);
    return { inputs, result, calculatedAt };
  }

  private lenderStamps(): Promise<LenderStamp[]> {
    // Only the lenders a new calculation would use. Switching one off or
    // on changes that set, which also makes saved results out of date.
    return this.db.lender.findMany({
      where: { active: true },
      select: { id: true, updatedAt: true },
    });
  }
}

/** A database row as the API returns it. */
function toScenario(row: ScenarioRow, lenders: LenderStamp[]): Scenario {
  // The JSON columns are parsed, not cast: a row that no longer fits the
  // schemas fails here instead of reaching the browser half right.
  const result = borrowingPowerSchema.parse(row.result);
  return {
    id: row.id,
    name: row.name,
    inputs: clientInputsSchema.parse(row.inputs),
    result,
    calculatedAt: row.calculatedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    lendersChanged: lendersChangedSince(
      row.calculatedAt,
      result.results.map((lenderResult) => lenderResult.lenderId),
      lenders
    ),
  };
}
