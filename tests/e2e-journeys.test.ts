import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { User } from "../src/models/User.ts";
import { Session } from "../src/models/Session.ts";
import { OneTimeToken } from "../src/models/OneTimeToken.ts";
import { RateLimit } from "../src/models/RateLimit.ts";
import { hashToken, generateRandomToken } from "../src/lib/auth/tokens.ts";

const BASE_URL = process.env.APP_URL || "http://localhost:3000";
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/pujasphere";

let ipCounter = 200;
function testFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("x-forwarded-for")) {
    headers.set("x-forwarded-for", `10.200.0.${ipCounter++}`);
  }
  return fetch(url, { ...options, headers });
}

describe("Phase 1 + Phase 2 End-to-End Audit & Journeys", () => {
  let committeeUserId: string = "";
  let volunteerUserId: string = "";
  let donorUserId: string = "";
  let verifiedSessionCookie: string = "";

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(MONGODB_URI);
    }
    // Clean up test data scoped to journey test users
    const journeyUsers = await User.find({ email: { $regex: /^journey\./i } }, { _id: 1 });
    const journeyUserIds = journeyUsers.map((u) => u._id);
    await Session.deleteMany({ userId: { $in: journeyUserIds } });
    await User.deleteMany({ email: { $regex: /^journey\./i } });
    await OneTimeToken.deleteMany({});
    await RateLimit.deleteMany({});
  });

  after(async () => {
    const journeyUsers = await User.find({ email: { $regex: /^journey\./i } }, { _id: 1 });
    const journeyUserIds = journeyUsers.map((u) => u._id);
    await Session.deleteMany({ userId: { $in: journeyUserIds } });
    await User.deleteMany({ email: { $regex: /^journey\./i } });
    await mongoose.disconnect();
  });

  // -------------------------------------------------------------
  // Phase 1: Health & Landing Page
  // -------------------------------------------------------------
  describe("Phase 1 Baseline Verification", () => {
    it("GET /api/health returns 200 with service info and connected database", async () => {
      const res = await testFetch(`${BASE_URL}/api/health`);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.status, "ok");
      assert.equal(data.service, "PujaSphere");
      assert.equal(data.database.status, "connected");
    });

    it("GET / returns 200 and loads landing page with festival branding", async () => {
      const res = await testFetch(`${BASE_URL}/`);
      assert.equal(res.status, 200);
      const text = await res.text();
      assert.ok(text.includes("PujaSphere"));
    });
  });

  // -------------------------------------------------------------
  // Journey A: Committee Member Applicant
  // -------------------------------------------------------------
});
