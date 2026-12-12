import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .min(3)
  .max(32)
  .regex(/^[A-Za-z0-9_.-]+$/, "Use letters, numbers, dot, dash or underscore");

export const emailSchema = z.string().trim().toLowerCase().email().max(254);

/** Length-based policy (NIST 800-63B style): 10+ chars, not trivially weak. */
export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(128)
  .refine((p) => !/^(.)\1+$/.test(p), "Password is too repetitive")
  .refine((p) => !["password123", "1234567890", "qwertyuiop"].includes(p.toLowerCase()), "Password is too common");

export const registerSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
  ref: z.string().trim().max(16).optional(),
});

export const loginSchema = z.object({ identifier: z.string().trim().min(1).max(254), password: z.string().min(1).max(128) });

export const profileSchema = z.object({
  displayName: z.string().trim().max(60).optional(),
  bio: z.string().trim().max(500).optional(),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/)
    .optional(),
});
