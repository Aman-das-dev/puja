import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
  isEmailDeliveryConfigured,
  devEmailOutbox,
} from "../src/lib/email/email-service.ts";
import { User } from "../src/models/User.ts";
import { OneTimeToken } from "../src/models/OneTimeToken.ts";
import { hashToken, generateRandomToken } from "../src/lib/auth/tokens.ts";
import { hashPassword } from "../src/lib/auth/password.ts";

const BASE_URL = process.env.APP_URL || "http://localhost:3000";
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/pujasphere";

let ipCounter = 800;
function testFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("x-forwarded-for")) {
    headers.set("x-forwarded-for", `10.80.0.${ipCounter++}`);
  }
  return fetch(url, { ...options, headers });
}

describe("Email Verification & Delivery Safety", () => {
  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(MONGODB_URI);
    }
  });

  after(async () => {
    // Clean up test users
    await User.deleteMany({ email: { $regex: /@email-test\.pujasphere\.org$/ } });
    await mongoose.disconnect();
  });

  describe("Provider Configuration Detection", () => {
    it("correctly identifies unconfigured SMTP when credentials are absent", () => {
      const origHost = process.env.SMTP_HOST;
      const origUser = process.env.SMTP_USER;
      const origPass = process.env.SMTP_PASSWORD;

      delete process.env.SMTP_HOST;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASSWORD;

      assert.equal(isEmailDeliveryConfigured(), false);

      if (origHost) process.env.SMTP_HOST = origHost;
      if (origUser) process.env.SMTP_USER = origUser;
      if (origPass) process.env.SMTP_PASSWORD = origPass;
    });

    it("correctly identifies configured SMTP when credentials are present", () => {
      const origHost = process.env.SMTP_HOST;
      const origUser = process.env.SMTP_USER;
      const origPass = process.env.SMTP_PASSWORD;

      process.env.SMTP_HOST = "smtp.test.org";
      process.env.SMTP_USER = "test-user";
      process.env.SMTP_PASSWORD = "test-pass";

      assert.equal(isEmailDeliveryConfigured(), true);

      delete process.env.SMTP_HOST;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASSWORD;
      if (origHost) process.env.SMTP_HOST = origHost;
      if (origUser) process.env.SMTP_USER = origUser;
      if (origPass) process.env.SMTP_PASSWORD = origPass;
    });
  });

  describe("Development Fallback & Simulation", () => {
    it("simulates delivery in development without SMTP and populates outbox", async () => {
      const origNodeEnv = process.env.NODE_ENV;
      Object.assign(process.env, { NODE_ENV: "development" });

      const testEmail = "dev-sim@email-test.pujasphere.org";
      const rawToken = generateRandomToken(32);

      const result = await sendVerificationEmail(testEmail, "Test Dev User", rawToken);

      assert.equal(result.success, true);
      assert.equal(result.mode, "simulated");
      assert.ok(result.previewUrl);
      assert.ok(result.previewUrl.includes(rawToken));

      // Verify devEmailOutbox was populated
      const found = devEmailOutbox.find((item) => item.to === testEmail);
      assert.ok(found);
      assert.ok(found.link.includes(rawToken));

      Object.assign(process.env, { NODE_ENV: origNodeEnv });
    });

    it("simulates password reset in development without SMTP", async () => {
      const origNodeEnv = process.env.NODE_ENV;
      Object.assign(process.env, { NODE_ENV: "development" });

      const testEmail = "dev-reset@email-test.pujasphere.org";
      const rawToken = generateRandomToken(32);

      const result = await sendPasswordResetEmail(testEmail, "Reset User", rawToken);

      assert.equal(result.success, true);
      assert.equal(result.mode, "simulated");
      assert.ok(result.previewUrl);
      assert.ok(result.previewUrl.includes(rawToken));

      Object.assign(process.env, { NODE_ENV: origNodeEnv });
    });
  });

  describe("Production Safeguards & Error Handling", () => {
    it("refuses to claim success when SMTP is unconfigured in production", async () => {
      const origNodeEnv = process.env.NODE_ENV || "test";
      const origHost = process.env.SMTP_HOST;
      const origUser = process.env.SMTP_USER;
      const origPass = process.env.SMTP_PASSWORD;

      Object.assign(process.env, { NODE_ENV: "production" });
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASSWORD;

      const result = await sendVerificationEmail(
        "prod-unconfigured@email-test.pujasphere.org",
        "Prod User",
        generateRandomToken(32)
      );

      assert.equal(result.success, false);
      assert.equal(result.mode, "unconfigured");
      assert.ok(result.error);

      Object.assign(process.env, { NODE_ENV: origNodeEnv });
      if (origHost) process.env.SMTP_HOST = origHost;
      if (origUser) process.env.SMTP_USER = origUser;
      if (origPass) process.env.SMTP_PASSWORD = origPass;
    });

    it("handles failed SMTP delivery safely with sanitized error", async () => {
      const origNodeEnv = process.env.NODE_ENV || "test";
      const origHost = process.env.SMTP_HOST;
      const origUser = process.env.SMTP_USER;
      const origPass = process.env.SMTP_PASSWORD;
      const origPort = process.env.SMTP_PORT;

      Object.assign(process.env, { NODE_ENV: "development" });
      // Point to an invalid host / port to trigger transport connection failure
      process.env.SMTP_HOST = "127.0.0.1";
      process.env.SMTP_PORT = "9999";
      process.env.SMTP_USER = "test-user";
      process.env.SMTP_PASSWORD = "secret-smtp-password";

      const result = await sendVerificationEmail(
        "failed-smtp@email-test.pujasphere.org",
        "Failed User",
        generateRandomToken(32)
      );

      assert.equal(result.success, false);
      assert.equal(result.mode, "failed");
      assert.ok(result.error);
      // Ensure password was not leaked in error string
      assert.ok(!result.error.includes("secret-smtp-password"));

      Object.assign(process.env, { NODE_ENV: origNodeEnv });
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_PORT;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASSWORD;
      if (origHost) process.env.SMTP_HOST = origHost;
      if (origPort) process.env.SMTP_PORT = origPort;
      if (origUser) process.env.SMTP_USER = origUser;
      if (origPass) process.env.SMTP_PASSWORD = origPass;
    });
  });

});
