import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";

const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(80),
  email: z.string().trim().email("Valid email address is required"),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid registration details" },
      { status: 400 }
    );
  }

  const { fullName, email, password } = parsed.data;
  const admin = createAdminClient();

  // Create user with email_confirm: true so no Gmail confirmation / OTP is required
  const { data, error } = await admin.auth.admin.createUser({
    email: email.toLowerCase(),
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (error || !data.user) {
    const isDuplicate =
      error?.message?.toLowerCase().includes("already") ||
      error?.status === 422;
    return NextResponse.json(
      {
        error: isDuplicate
          ? "An account with this email already exists. Please sign in instead."
          : error?.message || "Failed to create account",
      },
      { status: isDuplicate ? 409 : 400 }
    );
  }

  // Pre-create profile row cleanly
  await admin.from("profiles").upsert({
    id: data.user.id,
    full_name: fullName,
    email: email.toLowerCase(),
    is_platform_admin: false,
  });

  return NextResponse.json({ userId: data.user.id }, { status: 201 });
}
