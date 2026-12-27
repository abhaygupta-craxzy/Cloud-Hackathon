import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const envPath = path.join(process.cwd(), ".env.development.local");
if (!fs.existsSync(envPath)) {
  console.error("Missing .env.development.local. Aborting.");
  process.exit(1);
}

const env = Object.fromEntries(
  fs
    .readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const idx = l.indexOf("=");
      return [l.slice(0, idx).trim(), l.slice(idx + 1).trim()];
    })
);

const url = env.NEXT_PUBLIC_SUPABASE_URL || "";
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!url.startsWith("http://127.0.0.1:54321") && !url.startsWith("http://localhost:54321")) {
  console.error(`SAFETY ABORT: Refusing to seed non-local URL: ${url}`);
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function ensureUser({ email, password, fullName, isPlatformAdmin }) {
  const { data: listData, error: listErr } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  if (listErr) throw listErr;

  let user = listData.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error || !data.user) throw error || new Error(`Failed to create ${email}`);
    user = data.user;
  }

  const { error: profErr } = await admin.from("profiles").upsert({
    id: user.id,
    full_name: fullName,
    email: email.toLowerCase(),
    is_platform_admin: Boolean(isPlatformAdmin),
  });
  if (profErr) throw profErr;

  return user;
}

async function ensureTenant({ name, slug, orgType, ownerId }) {
  const { data: existing } = await admin
    .from("tenants")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  let tenant = existing;
  if (!tenant) {
    const { data, error } = await admin
      .from("tenants")
      .insert({
        name,
        slug,
        organization_type: orgType,
        status: "active",
        storage_limit: 15728640,
      })
      .select("*")
      .single();
    if (error || !data) throw error || new Error(`Failed to create tenant ${slug}`);
    tenant = data;

    await admin.from("folders").insert([
      { tenant_id: tenant.id, name: "Academic Documents", created_by: ownerId },
      { tenant_id: tenant.id, name: "Department Assets", created_by: ownerId },
      { tenant_id: tenant.id, name: "Archives", created_by: ownerId },
    ]);
  }
  return tenant;
}

async function ensureMembership({ tenantId, userId, role }) {
  const { error } = await admin
    .from("memberships")
    .upsert(
      { tenant_id: tenantId, user_id: userId, role, status: "active" },
      { onConflict: "tenant_id,user_id" }
    );
  if (error) throw error;
}

const owner1 = await ensureUser({
  email: "owner@campusdrive.test",
  password: "Owner@12345",
  fullName: "Campus Owner",
  isPlatformAdmin: true,
});

const member1 = await ensureUser({
  email: "member@campusdrive.test",
  password: "Member@12345",
  fullName: "Campus Member",
  isPlatformAdmin: false,
});

const owner2 = await ensureUser({
  email: "owner2@campusdrive.test",
  password: "Owner2@12345",
  fullName: "Second Tenant Owner",
  isPlatformAdmin: false,
});

const tenant1 = await ensureTenant({
  name: "ABES CSE Department",
  slug: "abes-cse-department",
  orgType: "Academic Department",
  ownerId: owner1.id,
});

const tenant2 = await ensureTenant({
  name: "Partner Robotics Club",
  slug: "partner-robotics-club",
  orgType: "Student Organization",
  ownerId: owner2.id,
});

await ensureMembership({ tenantId: tenant1.id, userId: owner1.id, role: "owner" });
await ensureMembership({ tenantId: tenant1.id, userId: member1.id, role: "member" });
await ensureMembership({ tenantId: tenant2.id, userId: owner2.id, role: "owner" });

console.log(
  JSON.stringify(
    {
      seeded: true,
      url,
      tenants: [
        { id: tenant1.id, name: tenant1.name },
        { id: tenant2.id, name: tenant2.name },
      ],
      accounts: [
        { email: "owner@campusdrive.test", role: "owner", platformAdmin: true, tenant: tenant1.name },
        { email: "member@campusdrive.test", role: "member", platformAdmin: false, tenant: tenant1.name },
        { email: "owner2@campusdrive.test", role: "owner", platformAdmin: false, tenant: tenant2.name },
      ],
    },
    null,
    2
  )
);
