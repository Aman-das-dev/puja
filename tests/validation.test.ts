import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  normalizeEmail,
} from "../src/lib/validation/auth.ts";

describe("Email Normalization", () => {
  it("trims whitespace and converts to lowercase", () => {
    assert.equal(
      normalizeEmail("  Pooja.Committee@Domain.ORG  "),
      "pooja.committee@domain.org"
    );
  });
});

describe("Registration Validation Schema", () => {
  const validBase = {
    name: "Sourav Ganguly",
    email: "sourav@pujasphere.org",
    password: "StrongPassword123!",
    confirmPassword: "StrongPassword123!",
    termsAccepted: true,
  };

  it("accepts valid registration for COMMITTEE_MEMBER", () => {
    const res = registerSchema.safeParse({
      ...validBase,
      registrationCategory: "COMMITTEE_MEMBER",
    });
    assert.equal(res.success, true);
  });

  it("accepts valid registration for VOLUNTEER", () => {
    const res = registerSchema.safeParse({
      ...validBase,
      registrationCategory: "VOLUNTEER",
    });
    assert.equal(res.success, true);
  });

  it("accepts valid registration for DONOR", () => {
    const res = registerSchema.safeParse({
      ...validBase,
      registrationCategory: "DONOR",
    });
    assert.equal(res.success, true);
  });

  it("rejects invalid registration category", () => {
    const res = registerSchema.safeParse({
      ...validBase,
      registrationCategory: "ADMINISTRATOR",
    });
    assert.equal(res.success, false);
  });

  it("rejects passwords shorter than 12 characters", () => {
    const res = registerSchema.safeParse({
      ...validBase,
      password: "Short1!",
      confirmPassword: "Short1!",
      registrationCategory: "DONOR",
    });
    assert.equal(res.success, false);
    if (!res.success) {
      assert.match(
        res.error.issues[0].message,
        /at least 12 characters/i
      );
    }
  });

  it("rejects mismatched passwords", () => {
    const res = registerSchema.safeParse({
      ...validBase,
      password: "StrongPassword123!",
      confirmPassword: "DifferentPassword123!",
      registrationCategory: "DONOR",
    });
    assert.equal(res.success, false);
    if (!res.success) {
      const issue = res.error.issues.find(
        (i) => i.path[0] === "confirmPassword"
      );
      assert.ok(issue);
      assert.match(issue.message, /passwords do not match/i);
    }
  });

  it("rejects registration without terms acceptance", () => {
    const res = registerSchema.safeParse({
      ...validBase,
      termsAccepted: false,
      registrationCategory: "VOLUNTEER",
    });
    assert.equal(res.success, false);
  });

  it("rejects invalid email formats", () => {
    const res = registerSchema.safeParse({
      ...validBase,
      email: "not-an-email",
      registrationCategory: "VOLUNTEER",
    });
    assert.equal(res.success, false);
  });
});

describe("Login Validation Schema", () => {
  it("accepts valid login format", () => {
    const res = loginSchema.safeParse({
      email: "user@example.com",
      password: "Password123456",
    });
    assert.equal(res.success, true);
  });

  it("rejects invalid email in login", () => {
    const res = loginSchema.safeParse({
      email: "invalid-email",
      password: "Password123456",
    });
    assert.equal(res.success, false);
  });

  it("rejects missing password in login", () => {
    const res = loginSchema.safeParse({
      email: "user@example.com",
      password: "",
    });
    assert.equal(res.success, false);
  });
});

describe("Email Verification & Password Reset Schemas", () => {
  it("validates token length for email verification", () => {
    const invalidRes = verifyEmailSchema.safeParse({ token: "too-short" });
    assert.equal(invalidRes.success, false);

    const validRes = verifyEmailSchema.safeParse({
      token: "a".repeat(64),
    });
    assert.equal(validRes.success, true);
  });

  it("validates forgot-password schema", () => {
    const res = forgotPasswordSchema.safeParse({ email: "user@example.com" });
    assert.equal(res.success, true);
  });

  it("validates reset-password schema with matching password", () => {
    const res = resetPasswordSchema.safeParse({
      token: "a".repeat(64),
      password: "NewStrongPassword2026!",
      confirmPassword: "NewStrongPassword2026!",
    });
    assert.equal(res.success, true);
  });

  it("rejects reset-password when passwords mismatch", () => {
    const res = resetPasswordSchema.safeParse({
      token: "a".repeat(64),
      password: "NewStrongPassword2026!",
      confirmPassword: "MismatchPassword2026!",
    });
    assert.equal(res.success, false);
  });
});
