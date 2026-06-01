import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, ensureOwnerAccount, sessionResponse } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { getSupabaseServiceClient } from "@/lib/supabase";
import { loginSchema } from "@/lib/validations";
import type { RoleName, SessionUser } from "@/types";

type LoginProfile = {
  id: string;
  login: string;
  display_name: string;
  password_hash: string;
  is_active: boolean;
  roles: { name: string } | Array<{ name: string }> | null;
};

function ipAddressOrNull(value: string) {
  const candidate = value.trim();
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(candidate)) return candidate;
  if (/^[a-f0-9:]+$/i.test(candidate) && candidate.includes(":")) return candidate;
  return null;
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const ipAddress = ipAddressOrNull(ip);
  const rate = checkRateLimit(`login:${ip}`);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Za dużo prób logowania. Spróbuj ponownie za ${rate.retryAfter}s.` },
      { status: 429 }
    );
  }

  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Niepoprawne dane logowania." }, { status: 400 });
  }

  try {
    await ensureOwnerAccount();
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, login, display_name, password_hash, is_active, roles(name)")
      .eq("login", parsed.data.login)
      .maybeSingle();

    if (error) throw error;
    if (!data || !data.is_active) {
      return NextResponse.json({ error: "Nieprawidłowy login lub hasło." }, { status: 401 });
    }

    const validPassword = await bcrypt.compare(parsed.data.password, data.password_hash);
    if (!validPassword) {
      return NextResponse.json({ error: "Nieprawidłowy login lub hasło." }, { status: 401 });
    }

    const profile = data as LoginProfile;
    const role = Array.isArray(profile.roles) ? profile.roles[0]?.name : profile.roles?.name;
    const user: SessionUser = {
      id: profile.id,
      login: profile.login,
      displayName: profile.display_name,
      role: (role || "Użytkownik") as RoleName
    };

    await supabase.from("profiles").update({ last_login_at: new Date().toISOString() }).eq("id", user.id);
    await supabase.from("activity_logs").insert({
      actor_id: user.id,
      action: "auth.login",
      entity_type: "profile",
      entity_id: user.id,
      metadata: { login: user.login, role: user.role },
      ip_address: ipAddress
    });

    const token = await createSessionToken(user);
    return sessionResponse(token, { user });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Nie udało się zalogować.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
