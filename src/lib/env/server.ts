import { z } from "zod";

/**
 * Server-side environment variable schema.
 * Validated at application startup — never exposed to client-side code.
 */
const serverEnvSchema = z.object({
  MONGODB_URI: z
    .string()
    .min(1, "MONGODB_URI is required and must not be empty")
    .startsWith("mongodb", "MONGODB_URI must be a valid MongoDB connection string")
    .default("mongodb://localhost:27017/pujasphere"),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  APP_URL: z
    .string()
    .url("APP_URL must be a valid URL")
    .default("http://localhost:3000"),
  SESSION_COOKIE_NAME: z
    .string()
    .min(1)
    .default("pujasphere_session"),
  SESSION_TTL_HOURS: z.coerce
    .number()
    .positive()
    .default(72),
  VERIFICATION_TOKEN_TTL_MINUTES: z.coerce
    .number()
    .positive()
    .default(30),
  PASSWORD_RESET_TOKEN_TTL_MINUTES: z.coerce
    .number()
    .positive()
    .default(30),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  EMAIL_FROM: z
    .string()
    .default("PujaSphere <noreply@pujasphere.org>"),
  AUTH_RATE_LIMIT_WINDOW_SECONDS: z.coerce
    .number()
    .positive()
    .default(60),
  AUTH_RATE_LIMIT_MAX_ATTEMPTS: z.coerce
    .number()
    .positive()
    .default(5),
  // Razorpay Payment Gateway
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  NEXT_PUBLIC_RAZORPAY_KEY_ID: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Validates and returns the server environment variables.
 * Throws a descriptive error if validation fails.
 */
export function getServerEnv(): ServerEnv {
  const result = serverEnvSchema.safeParse(process.env);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");

    throw new Error(
      `❌ Invalid server environment variables:\n${formatted}\n\nPlease check your .env.local file.`
    );
  }

  return result.data;
}
