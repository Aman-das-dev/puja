import { connectToDatabase } from "@/lib/db";
import { AuditLog } from "@/models/AuditLog";
import type { AuditLogAction } from "@/types";

export interface LogAuditParams {
  userId: string;
  committeeId?: string;
  action: AuditLogAction;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

/**
 * Records an immutable audit log entry for sensitive workspace operations.
 * Safe against unexpected logging failures so critical mutations are not blocked.
 */
export async function logAuditEvent(params: LogAuditParams): Promise<void> {
  try {
    await connectToDatabase();
    await AuditLog.create({
      userId: params.userId,
      committeeId: params.committeeId,
      action: params.action,
      metadata: params.metadata || {},
      ipAddress: params.ipAddress,
    });
  } catch (err) {
    console.warn("⚠️ Failed to write audit log entry:", (err as Error).message);
  }
}
