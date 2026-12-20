import { createAdminClient } from "@/lib/supabase/server";

interface LogActivityInput {
  tenantId: string;
  userId: string | null;
  action: string;
  resourceType: "file" | "folder" | "member" | "invitation" | "tenant" | "auth";
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
}

export async function logActivity(input: LogActivityInput): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from("activity_logs").insert({
      tenant_id: input.tenantId,
      user_id: input.userId,
      action: input.action,
      resource_type: input.resourceType,
      resource_id: input.resourceId ?? null,
      metadata: input.metadata ?? {},
    });
  } catch (err) {
    console.error("Failed to record activity log:", err);
  }
}

