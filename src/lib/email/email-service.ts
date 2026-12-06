import nodemailer from "nodemailer";
import { getServerEnv } from "../env/server.ts";

export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  previewUrl?: string;
  mode: "smtp" | "simulated" | "unconfigured" | "failed";
  error?: string;
}

// Development fallback cache for testing without real SMTP credentials
export const devEmailOutbox: Array<{
  to: string;
  subject: string;
  link: string;
  timestamp: string;
}> = [];

/**
 * Checks whether an outbound SMTP provider is configured.
 */
export function isEmailDeliveryConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD);
}

/**
 * Returns a configured Nodemailer transporter or null if SMTP is not configured.
 */
export function getTransporter() {
  const env = getServerEnv();

  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD) {
    return nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASSWORD,
      },
    });
  }

  return null;
}

/**
 * Sends a PujaSphere verification email with single-use token link.
 */
