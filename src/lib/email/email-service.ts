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
export async function sendVerificationEmail(
  to: string,
  name: string,
  rawToken: string
): Promise<SendEmailResult> {
  const env = getServerEnv();
  const verifyUrl = `${env.APP_URL}/verify-email?token=${encodeURIComponent(
    rawToken
  )}`;
  const subject = "Verify your PujaSphere account";

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>${subject}</title>
      </head>
      <body style="font-family: Arial, sans-serif; background-color: #fefdfb; margin: 0; padding: 24px; color: #6e1f39;">
        <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; background-color: #ffffff; border: 1px solid #f6e7b0; border-radius: 12px; overflow: hidden;">
          <tr>
            <td style="background-color: #6e1f39; padding: 24px; text-align: center;">
              <h1 style="color: #f0d47d; margin: 0; font-size: 24px;">PujaSphere</h1>
              <p style="color: #f5ced6; margin: 4px 0 0; font-size: 13px;">One Platform. Every Puja. Every Community.</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px 24px;">
              <h2 style="color: #6e1f39; margin-top: 0;">Welcome, ${name}!</h2>
              <p style="color: #4a1526; line-height: 1.6;">Thank you for registering on PujaSphere. Please confirm your email address by clicking the button below:</p>
              <div style="text-align: center; margin: 32px 0;">
                <a href="${verifyUrl}" style="background-color: #9b2547; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Verify Email Address</a>
              </div>
              <p style="color: #71411c; font-size: 13px; line-height: 1.5;">This verification link will expire in ${env.VERIFICATION_TOKEN_TTL_MINUTES} minutes. If you did not create a PujaSphere account, you can safely ignore this email.</p>
              <hr style="border: 0; border-top: 1px solid #f6e7b0; margin: 24px 0;" />
              <p style="color: #999999; font-size: 12px; word-break: break-all;">If the button does not work, copy and paste this link into your browser:<br/><a href="${verifyUrl}" style="color: #9b2547;">${verifyUrl}</a></p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  const text = `Welcome to PujaSphere, ${name}!\n\nPlease verify your email address by visiting this link:\n${verifyUrl}\n\nThis link will expire in ${env.VERIFICATION_TOKEN_TTL_MINUTES} minutes. If you did not create an account, please ignore this email.`;

  const transporter = getTransporter();

  if (transporter) {
    try {
      const info = await transporter.sendMail({
        from: env.EMAIL_FROM,
        to,
        subject,
        text,
        html,
      });
      return { success: true, messageId: info.messageId, mode: "smtp" };
    } catch (err) {
      const sanitized = (err as Error).message.replace(/pass(word)?\s*[:=]\s*\S+/gi, "password=[REDACTED]");
      console.error(`❌ [PujaSphere Email] Verification email SMTP failure for ${to}: ${sanitized}`);
      return { success: false, mode: "failed", error: sanitized };
    }
  }

  // Development Fallback: Only permitted in development / test environments
  if (env.NODE_ENV !== "production") {
    console.log(
      `\n📧 [DEV EMAIL] Verification Link for ${to}:\n🔗 ${verifyUrl}\n`
    );
    devEmailOutbox.push({
      to,
      subject,
      link: verifyUrl,
      timestamp: new Date().toISOString(),
    });
    if (devEmailOutbox.length > 50) devEmailOutbox.shift();
    return { success: true, previewUrl: verifyUrl, mode: "simulated" };
  }

  console.warn(`⚠️ [PujaSphere Email] Failed to send verification email to ${to}: SMTP is not configured in production.`);
  return { success: false, mode: "unconfigured", error: "SMTP is not configured in production environment." };
}

/**
 * Sends a PujaSphere password reset email.
 */
export async function sendPasswordResetEmail(
  to: string,
  name: string,
  rawToken: string
): Promise<SendEmailResult> {
  const env = getServerEnv();
  const resetUrl = `${env.APP_URL}/reset-password?token=${encodeURIComponent(
    rawToken
  )}`;
  const subject = "Reset your PujaSphere password";

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>${subject}</title>
      </head>
      <body style="font-family: Arial, sans-serif; background-color: #fefdfb; margin: 0; padding: 24px; color: #6e1f39;">
        <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; background-color: #ffffff; border: 1px solid #f6e7b0; border-radius: 12px; overflow: hidden;">
          <tr>
            <td style="background-color: #6e1f39; padding: 24px; text-align: center;">
              <h1 style="color: #f0d47d; margin: 0; font-size: 24px;">PujaSphere</h1>
              <p style="color: #f5ced6; margin: 4px 0 0; font-size: 13px;">Security Notification</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px 24px;">
              <h2 style="color: #6e1f39; margin-top: 0;">Hello, ${name}</h2>
              <p style="color: #4a1526; line-height: 1.6;">We received a request to reset your PujaSphere account password. Click the button below to choose a new password:</p>
              <div style="text-align: center; margin: 32px 0;">
                <a href="${resetUrl}" style="background-color: #9b2547; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Reset Password</a>
              </div>
              <p style="color: #71411c; font-size: 13px; line-height: 1.5;">This link will expire in ${env.PASSWORD_RESET_TOKEN_TTL_MINUTES} minutes. If you did not request a password reset, you can safely ignore this email—your password remains secure.</p>
              <hr style="border: 0; border-top: 1px solid #f6e7b0; margin: 24px 0;" />
              <p style="color: #999999; font-size: 12px; word-break: break-all;">Link:<br/><a href="${resetUrl}" style="color: #9b2547;">${resetUrl}</a></p>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  const text = `Hello ${name},\n\nA password reset was requested for your PujaSphere account. Reset your password by visiting this link:\n${resetUrl}\n\nThis link will expire in ${env.PASSWORD_RESET_TOKEN_TTL_MINUTES} minutes. If you did not request this, please ignore this email.`;

  const transporter = getTransporter();

  if (transporter) {
    try {
      const info = await transporter.sendMail({
        from: env.EMAIL_FROM,
        to,
        subject,
        text,
        html,
      });
      return { success: true, messageId: info.messageId, mode: "smtp" };
    } catch (err) {
      const sanitized = (err as Error).message.replace(/pass(word)?\s*[:=]\s*\S+/gi, "password=[REDACTED]");
      console.error(`❌ [PujaSphere Email] Password reset email SMTP failure for ${to}: ${sanitized}`);
      return { success: false, mode: "failed", error: sanitized };
    }
  }

  // Development Fallback: Only permitted in development / test environments
  if (env.NODE_ENV !== "production") {
    console.log(
      `\n📧 [DEV EMAIL] Password Reset Link for ${to}:\n🔗 ${resetUrl}\n`
    );
    devEmailOutbox.push({
      to,
      subject,
      link: resetUrl,
      timestamp: new Date().toISOString(),
    });
    if (devEmailOutbox.length > 50) devEmailOutbox.shift();
    return { success: true, previewUrl: resetUrl, mode: "simulated" };
  }

  console.warn(`⚠️ [PujaSphere Email] Failed to send password reset email to ${to}: SMTP is not configured in production.`);
  return { success: false, mode: "unconfigured", error: "SMTP is not configured in production environment." };
}

/**
 * Sends a notification email when a membership application is submitted.
 */
export async function sendApplicationSubmittedEmail(
  to: string,
  name: string,
  committeeName: string,
  applicationNumber: string
): Promise<SendEmailResult> {
  const env = getServerEnv();
  const subject = `Membership Application Received - ${committeeName}`;
  const text = `Hello ${name},\n\nYour membership application (${applicationNumber}) for ${committeeName} has been received and is pending administrator review.\n\nYou can track its progress on your PujaSphere dashboard.`;
  const transporter = getTransporter();

  if (transporter) {
    const info = await transporter.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      text,
    });
    return { success: true, messageId: info.messageId, mode: "smtp" };
  }

  if (env.NODE_ENV !== "production") {
    console.log(`\n📧 [DEV EMAIL] Application Submitted for ${to} (${committeeName}: ${applicationNumber})`);
    return { success: true, mode: "simulated" };
  }

  return { success: true, mode: "unconfigured" };
}

/**
 * Sends a notification email when a membership application is approved.
 */
export async function sendApplicationApprovedEmail(
  to: string,
  name: string,
  committeeName: string,
  membershipNumber: string
): Promise<SendEmailResult> {
  const env = getServerEnv();
  const subject = `Welcome! Your Membership for ${committeeName} is Approved`;
  const text = `Congratulations ${name}!\n\nYour membership application for ${committeeName} has been approved.\nYour official Member ID is: ${membershipNumber}.\n\nYou can view your Digital ID card and download your card at: ${env.APP_URL}/memberships`;
  const transporter = getTransporter();

  if (transporter) {
    const info = await transporter.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      text,
    });
    return { success: true, messageId: info.messageId, mode: "smtp" };
  }

  if (env.NODE_ENV !== "production") {
    console.log(`\n📧 [DEV EMAIL] Application Approved for ${to} (${committeeName}: ${membershipNumber})`);
    return { success: true, mode: "simulated" };
  }

  return { success: true, mode: "unconfigured" };
}

/**
 * Sends a notification email when a membership application is rejected.
 */
export async function sendApplicationRejectedEmail(
  to: string,
  name: string,
  committeeName: string,
  reviewNote?: string
): Promise<SendEmailResult> {
  const env = getServerEnv();
  const subject = `Update regarding your membership application - ${committeeName}`;
  const text = `Hello ${name},\n\nYour membership application for ${committeeName} was reviewed. At this time, the committee was unable to approve the application.${reviewNote ? `\n\nNote from reviewer: ${reviewNote}` : ""}\n\nThank you for your interest in PujaSphere.`;
  const transporter = getTransporter();

  if (transporter) {
    const info = await transporter.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      text,
    });
    return { success: true, messageId: info.messageId, mode: "smtp" };
  }

  if (env.NODE_ENV !== "production") {
    console.log(`\n📧 [DEV EMAIL] Application Rejected for ${to} (${committeeName})`);
    return { success: true, mode: "simulated" };
  }

  return { success: true, mode: "unconfigured" };
}

/**
 * Sends a notification email when a volunteer application is approved.
 */
export async function sendVolunteerApplicationApprovedEmail(
  to: string,
  name: string,
  committeeName: string
): Promise<SendEmailResult> {
  const env = getServerEnv();
  const subject = `Welcome Volunteer! Application Approved for ${committeeName}`;
  const text = `Congratulations ${name}!\n\nYour volunteer application for ${committeeName} has been approved.\n\nYou can view upcoming shifts and assignments at: ${env.APP_URL}/workspaces`;
  const transporter = getTransporter();

  if (transporter) {
    const info = await transporter.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      text,
    });
    return { success: true, messageId: info.messageId, mode: "smtp" };
  }

  if (env.NODE_ENV !== "production") {
    console.log(`\n📧 [DEV EMAIL] Volunteer Application Approved for ${to} (${committeeName})`);
    return { success: true, mode: "simulated" };
  }

  return { success: true, mode: "unconfigured" };
}

/**
 * Sends a notification email when a volunteer application is rejected.
 */
export async function sendVolunteerApplicationRejectedEmail(
  to: string,
  name: string,
  committeeName: string,
  rejectionReason?: string
): Promise<SendEmailResult> {
  const env = getServerEnv();
  const subject = `Update regarding your volunteer application - ${committeeName}`;
  const text = `Hello ${name},\n\nYour volunteer application for ${committeeName} was reviewed. At this time, the committee was unable to accept the application.${rejectionReason ? `\n\nReason: ${rejectionReason}` : ""}\n\nThank you for your devotion and willingness to serve.`;
  const transporter = getTransporter();

  if (transporter) {
    const info = await transporter.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      text,
    });
    return { success: true, messageId: info.messageId, mode: "smtp" };
  }

  if (env.NODE_ENV !== "production") {
    console.log(`\n📧 [DEV EMAIL] Volunteer Application Rejected for ${to} (${committeeName})`);
    return { success: true, mode: "simulated" };
  }

  return { success: true, mode: "unconfigured" };
}

/**
 * Sends a notification email when a volunteer is assigned to a shift.
 */
export async function sendShiftAssignedEmail(
  to: string,
  name: string,
  committeeName: string,
  shiftTitle: string,
  startTime: string,
  venue: string
): Promise<SendEmailResult> {
  const env = getServerEnv();
  const subject = `New Shift Assignment: ${shiftTitle} (${committeeName})`;
  const text = `Hello ${name},\n\nYou have been scheduled for a shift with ${committeeName}.\n\nShift: ${shiftTitle}\nTime: ${startTime}\nVenue: ${venue}\n\nPlease check your volunteer dashboard at: ${env.APP_URL}/workspaces`;
  const transporter = getTransporter();

  if (transporter) {
    const info = await transporter.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      text,
    });
    return { success: true, messageId: info.messageId, mode: "smtp" };
  }

  if (env.NODE_ENV !== "production") {
    console.log(`\n📧 [DEV EMAIL] Shift Assigned to ${to} (${shiftTitle} @ ${venue})`);
    return { success: true, mode: "simulated" };
  }

  return { success: true, mode: "unconfigured" };
}

/**
 * Sends a notification email when a shift is cancelled.
 */
export async function sendShiftCancelledEmail(
  to: string,
  name: string,
  committeeName: string,
  shiftTitle: string
): Promise<SendEmailResult> {
  const env = getServerEnv();
  const subject = `Shift Update: ${shiftTitle} has been Cancelled`;
  const text = `Hello ${name},\n\nThe scheduled shift "${shiftTitle}" for ${committeeName} has been cancelled by the committee coordinator.\n\nThank you for your understanding.`;
  const transporter = getTransporter();

  if (transporter) {
    const info = await transporter.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      text,
    });
    return { success: true, messageId: info.messageId, mode: "smtp" };
  }

  if (env.NODE_ENV !== "production") {
    console.log(`\n📧 [DEV EMAIL] Shift Cancelled for ${to} (${shiftTitle})`);
    return { success: true, mode: "simulated" };
  }

  return { success: true, mode: "unconfigured" };
}

