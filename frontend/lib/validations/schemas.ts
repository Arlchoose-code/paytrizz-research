import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required"),
    new_password: z.string().min(10, "New password must be at least 10 characters"),
    confirm_password: z.string().min(10, "Please confirm your new password"),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10, "Invalid reset token"),
    new_password: z.string().min(10, "New password must be at least 10 characters"),
    confirm_password: z.string().min(10, "Please confirm your new password"),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export const inquirySchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.string().trim().email("Valid email is required").max(160),
  company: z.string().trim().max(120).optional().or(z.literal("")),
  inquiry_type: z.string().trim().min(2).max(60),
  subject: z.string().trim().min(3, "Subject is required").max(200),
  message: z.string().trim().min(15, "Please share at least 15 characters").max(4000),
  website: z.string().max(200).optional(), // honeypot
});

export const newsletterSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(160),
  name: z.string().trim().max(120).optional().or(z.literal("")),
});

export const mailboxCreateSchema = z.object({
  local_part: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Minimum 2 characters")
    .max(40, "Maximum 40 characters")
    .regex(/^[a-z0-9][a-z0-9._-]*[a-z0-9]$/, "Use lowercase letters, numbers, dot, underscore, or hyphen"),
  display_name: z.string().trim().min(2, "Display name is required").max(120),
});
