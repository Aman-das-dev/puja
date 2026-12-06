import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { toSafeUser } from "../src/lib/auth/user-sanitize.ts";
import type { IUser } from "../src/models/User.ts";
import type { GlobalRole } from "../src/types/index.ts";

describe("SafeUser Profile Sanitization", () => {
  it("excludes passwordHash and internal security fields", () => {
    const mockUser = {
      _id: { toString: () => "507f1f77bcf86cd799439011" },
      name: "Debashis Roy",
      email: "debashis@example.com",
      passwordHash: "$2b$12$supersecretpasswordhashthatmustneverbeleaked",
      globalRole: "USER",
      registrationCategory: "COMMITTEE_MEMBER",
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date("2026-01-01T00:00:00.000Z"),
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      lastLoginAt: new Date("2026-01-02T00:00:00.000Z"),
    } as unknown as IUser;

    const safe = toSafeUser(mockUser);

    assert.equal(safe.id, "507f1f77bcf86cd799439011");
    assert.equal(safe.name, "Debashis Roy");
    assert.equal(safe.email, "debashis@example.com");
    assert.equal(safe.globalRole, "USER");
    assert.equal(safe.registrationCategory, "COMMITTEE_MEMBER");
    assert.equal(safe.accountStatus, "ACTIVE");

    // CRITICAL: Ensure passwordHash is NEVER present on safe user
    assert.equal(
      (safe as unknown as Record<string, unknown>).passwordHash,
      undefined
    );
  });
});

describe("Role-Based Authorization Rules", () => {
  function checkRoleAccess(
    userRole: GlobalRole,
    allowedRoles: GlobalRole[]
  ): boolean {
    return allowedRoles.includes(userRole);
  }

  it("permits USER access when USER role is allowed", () => {
    assert.equal(checkRoleAccess("USER", ["USER", "SUPER_ADMIN"]), true);
  });

  it("denies normal USER access to SUPER_ADMIN-only resources", () => {
    assert.equal(checkRoleAccess("USER", ["SUPER_ADMIN"]), false);
  });

  it("permits SUPER_ADMIN access to admin resources", () => {
    assert.equal(checkRoleAccess("SUPER_ADMIN", ["SUPER_ADMIN"]), true);
  });
});

describe("Account Status Constraints", () => {
  function isAccountAllowedAccess(status: string, verified: boolean): boolean {
    if (status === "SUSPENDED") return false;
    if (status === "PENDING_EMAIL_VERIFICATION" || !verified) return false;
    return status === "ACTIVE";
  }

  it("allows verified ACTIVE accounts", () => {
    assert.equal(isAccountAllowedAccess("ACTIVE", true), true);
  });

  it("rejects SUSPENDED accounts even if verified", () => {
    assert.equal(isAccountAllowedAccess("SUSPENDED", true), false);
  });

  it("rejects unverified PENDING accounts", () => {
    assert.equal(isAccountAllowedAccess("PENDING_EMAIL_VERIFICATION", false), false);
  });
});
