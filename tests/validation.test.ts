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

