import { z } from 'zod';

/**
 * Zod Validators - Shared validation schemas
 *
 * Naming Convention:
 * - Schema: camelCaseSchema (e.g., userSchema, loginSchema)
 * - Type from schema: use z.infer<typeof schema>
 */

// Common validators
export const emailSchema = z.string().email('Please enter a valid email address');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least 1 uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least 1 lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least 1 number');

export const requiredStringSchema = z.string().min(1, 'This field is required');

// Auth schemas
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Please enter your password'),
});

export const registerSchema = z
  .object({
    firstName: z.string().min(1, 'First name is required'),
    lastName: z.string().min(1, 'Last name is required'),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    termsAccepted: z.boolean().refine((val) => val === true, {
      message: 'You must accept the terms and conditions',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const updateUserSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: emailSchema.optional(),
});

// Infer types from schemas
export type LoginFormData = z.infer<typeof loginSchema>;
export type RegisterFormData = z.infer<typeof registerSchema>;
export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;
export type UpdateUserFormData = z.infer<typeof updateUserSchema>;

// AI config schema
export const aiConfigSchema = z
  .object({
    provider: z.enum(['openai', 'ollama', 'claude', 'custom']),
    baseUrl: z.string(),
    apiKey: z.string(),
    model: z.string().min(1, 'Model name is required'),
  })
  .superRefine((data, ctx) => {
    if ((data.provider === 'ollama' || data.provider === 'custom') && !data.baseUrl.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Base URL is required for Ollama and Custom providers',
        path: ['baseUrl'],
      });
    }
  });

export type AiConfigFormValues = z.infer<typeof aiConfigSchema>;
