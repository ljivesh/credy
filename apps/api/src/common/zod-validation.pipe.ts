import { BadRequestException, type PipeTransform } from '@nestjs/common';
import type { z } from 'zod';

/**
 * Validates a request body with a zod schema, so the API applies exactly the
 * rules the web form does. Use it per route:
 * `@Body(new ZodValidationPipe(schema)) body: z.infer<typeof schema>`.
 *
 * Invalid input gets a 400 whose body lists every problem:
 * `{ message: 'Validation failed', errors: [{ field, message }] }`.
 */
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;

    throw new BadRequestException({
      message: 'Validation failed',
      errors: result.error.issues.map((issue) => ({
        // "" when the body itself is wrong, e.g. not an object.
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
}
