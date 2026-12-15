import { z } from 'zod';

const currencySchema = z.enum(['ETB', 'USD', 'EUR', 'GBP']);
const passwordSchema = z.string().min(8);

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    currency: currencySchema.optional(),
  })
  .refine((value) => value.name !== undefined || value.currency !== undefined, {
    message: 'At least one field is required',
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
