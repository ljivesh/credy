// PrismaClient must be a real import, not `import type`: NestJS injects it.
import { PrismaClient, toLender } from '@credy/db';
import { type ChatToolName, clientInputsSchema } from '@credy/schemas';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
// CalculatorService must be a real import too, for the same reason.
import { CalculatorService } from '../calculator/calculator.service.js';
import type { LlmTool } from './llm.js';

/** What a tool hands back to the model. Always JSON text. */
export interface ToolOutcome {
  ok: boolean;
  content: string;
}

/**
 * The assistant's tools: what the model is told about them, and the code
 * that runs when it calls one.
 *
 * This is the only way the assistant gets a borrowing figure. The tool runs
 * the same CalculatorService as the Calculate button, so the assistant's
 * numbers and the app's numbers cannot disagree.
 */
@Injectable()
export class ChatTools {
  constructor(
    private readonly calculator: CalculatorService,
    private readonly db: PrismaClient
  ) {}

  /** The tool list sent to the model with every turn. */
  readonly definitions: (LlmTool & { name: ChatToolName })[] = [
    {
      name: 'calculate_borrowing_power',
      description:
        "Runs the borrowing power calculator for a client and returns every lender's result, best first: maximum borrowing, which limit applied (servicing or dti), monthly repayment, and the working (living expenses used, rental income counted, card commitment, monthly surplus, both limits). Call this for ANY borrowing amount, limit or repayment. For a what-if question, call it again with the changed details and compare. All amounts are AUD.",
      // Generated from the same schema the API validates the form with, so
      // the model is told exactly the fields and limits the API enforces.
      parameters: z.toJSONSchema(clientInputsSchema),
    },
    {
      name: 'get_lender_rules',
      description:
        'Returns the rules of every lender: interest rate, assessment buffer, share of rental income counted, credit card commitment percentage, minimum living expenses (single, couple, per dependant) and maximum debt-to-income ratio. Call this for questions about a lender\'s policy or to explain why lenders differ.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  ];

  /** Whether `name` is one of the tools above. */
  isTool(name: string): name is ChatToolName {
    return this.definitions.some((tool) => tool.name === name);
  }

  /**
   * Runs a tool the model asked for. Never throws for a bad request from
   * the model: the problem goes back to it as the tool's answer, so it can
   * correct itself or ask the broker for what is missing.
   */
  async run(name: string, argumentsJson: string): Promise<ToolOutcome> {
    if (!this.isTool(name)) {
      return failure(`There is no tool called "${name}".`);
    }

    let args: unknown;
    try {
      // No arguments arrives as an empty string from some models.
      args = argumentsJson.trim() ? JSON.parse(argumentsJson) : {};
    } catch {
      return failure('The arguments were not valid JSON.');
    }

    if (name === 'get_lender_rules') {
      const rows = await this.db.lender.findMany({
        where: { active: true },
        orderBy: { name: 'asc' },
      });
      return success({ lenders: rows.map(toLender) });
    }

    // calculate_borrowing_power: the model's arguments get the same
    // validation as a request from the form.
    const inputs = clientInputsSchema.safeParse(args);
    if (!inputs.success) {
      return failure('The client details are not valid.', {
        problems: inputs.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }
    return success({
      // Echoed back so the model can see what was actually calculated,
      // including defaults such as the loan term.
      inputsUsed: inputs.data,
      ...(await this.calculator.calculate(inputs.data)),
    });
  }
}

function success(data: object): ToolOutcome {
  return { ok: true, content: JSON.stringify(data) };
}

function failure(error: string, details: object = {}): ToolOutcome {
  return { ok: false, content: JSON.stringify({ error, ...details }) };
}
