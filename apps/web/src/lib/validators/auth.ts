import * as z from 'zod';

const CONSTRAINTS = {
  NAME: { MAX: 50 },
  EMAIL: { MAX: 255, MIN: 3 },
  PASSWORD: { MIN: 8, MAX: 100 },
} as const;

const baseStringSchema = (field: string) =>
  z.string().min(1, `${field} is required`).trim();

export const nameSchema = (field: string) =>
  baseStringSchema(field).max(
    CONSTRAINTS.NAME.MAX,
    `${field} must be at most ${CONSTRAINTS.NAME.MAX} characters`
  );

export const passwordSchema = z
  .string()
  .min(
    CONSTRAINTS.PASSWORD.MIN,
    `Password must be at least ${CONSTRAINTS.PASSWORD.MIN} characters`
  )
  .max(
    CONSTRAINTS.PASSWORD.MAX,
    `Password must be at most ${CONSTRAINTS.PASSWORD.MAX} characters`
  )
  .regex(
    /^(?=.*[a-zA-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/,
    'Password must contain at least one letter, one number, and one special character'
  );

export const emailSchema = z.object({
  email: z
    .string()
    .email('Invalid email address')
    .min(
      CONSTRAINTS.EMAIL.MIN,
      `Email must be at least ${CONSTRAINTS.EMAIL.MIN} characters`
    )
    .max(
      CONSTRAINTS.EMAIL.MAX,
      `Email must be at most ${CONSTRAINTS.EMAIL.MAX} characters`
    )
    .trim(),
});

export const loginSchema = emailSchema.extend({
  password: passwordSchema,
});

export const registerSchema = emailSchema.extend({
  password: passwordSchema,
  firstName: nameSchema('First name'),
  lastName: nameSchema('Last name'),
});

export const accountUpdateSchema = z.object({
  firstName: nameSchema('First name').optional(),
  lastName: nameSchema('Last name').optional(),
  displayName: nameSchema('Display name').optional(),
  primaryEmail: emailSchema.shape.email.optional(),
  password: passwordSchema.or(z.string().length(0)).optional(),
});

export type EmailSchema = z.infer<typeof emailSchema>;
export type LoginSchema = z.infer<typeof loginSchema>;
export type RegisterSchema = z.infer<typeof registerSchema>;
export type AccountUpdateSchema = z.infer<typeof accountUpdateSchema>;
