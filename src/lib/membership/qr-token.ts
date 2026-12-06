import crypto from "node:crypto";
import QRCode from "qrcode";
import { getServerEnv } from "../env/server.ts";

/**
 * Produces a deterministic SHA-256 hash of a raw QR verification token.
 */
export function hashQrToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

/**
 * Generates an opaque, cryptographically random 32-byte QR token
 * along with its SHA-256 hash for database storage.
 */
export function generateQrVerificationToken(): {
  rawToken: string;
  tokenHash: string;
} {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashQrToken(rawToken);
  return { rawToken, tokenHash };
}

/**
 * Builds the absolute verification URL for scanning in the real world.
 */
export function getQrVerificationUrl(rawToken: string): string {
  const env = getServerEnv();
  return `${env.APP_URL}/verify/membership/${encodeURIComponent(rawToken)}`;
}

/**
 * Generates a Data URL (PNG base64) QR code for digital card display or PDF embedding.
 */
export async function generateQrCodeDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 200,
    color: {
      dark: "#6e1f39", // PujaSphere deep maroon
      light: "#ffffff",
    },
  });
}

/**
 * Generates a raw PNG Buffer of the QR code for PDFKit embedding.
 */
export async function generateQrCodeBuffer(url: string): Promise<Buffer> {
  return QRCode.toBuffer(url, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 200,
    color: {
      dark: "#6e1f39",
      light: "#ffffff",
    },
  });
}
