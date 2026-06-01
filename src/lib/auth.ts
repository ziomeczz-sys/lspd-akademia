import bcrypt from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServiceClient } from "@/lib/supabase";
import type { RoleName, SessionUser } from "@/types";

export const SESSION_COOKIE = "lspd_session";
const encoder = new TextEncoder();
const DEVELOPMENT_JWT_SECRET = "development-secret-change-me-development";

function sessionCookieSecure() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "";
  return appUrl.startsWith("https://");
}

function jwtSecret() {
  const secret = process.env.JWT_SECRET || (process.env.NODE_ENV === "production" ? "" : DEVELOPMENT_JWT_SECRET);
  if (!secret) {
    throw new Error("Brak JWT_SECRET. Ustaw zmienną w .env.local lub uruchom w trybie development.");
  }
  if (process.env.NODE_ENV === "production" && secret.length < 32) {
    throw new Error("JWT_SECRET musi mieć minimum 32 znaki.");
  }
  return encoder.encode(secret);
}

export async function createSessionToken(user: SessionUser) {
  return new SignJWT({
    login: user.login,
    displayName: user.displayName,
    role: user.role
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(jwtSecret());
}

export async function verifySessionToken(token?: string): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, jwtSecret());
    if (!payload.sub || !payload.login || !payload.displayName || !payload.role) return null;
    return {
      id: payload.sub,
      login: String(payload.login),
      displayName: String(payload.displayName),
      role: payload.role as RoleName
    };
  } catch {
    return null;
  }
}

export async function getSessionFromRequest(request: NextRequest) {
  return verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
}

export function sessionResponse(token: string, payload: unknown) {
  const response = NextResponse.json(payload);
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: sessionCookieSecure(),
    path: "/",
    maxAge: 60 * 60 * 12
  });
  return response;
}

export function clearSessionResponse() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: sessionCookieSecure(),
    path: "/",
    maxAge: 0
  });
  return response;
}

export function hasRole(user: SessionUser, roles: RoleName[]) {
  return roles.includes(user.role);
}

export async function requireSession(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session) {
    return { session: null, response: NextResponse.json({ error: "Brak aktywnej sesji." }, { status: 401 }) };
  }
  return { session, response: null };
}

export async function requireRole(request: NextRequest, roles: RoleName[]) {
  const { session, response } = await requireSession(request);
  if (response) return { session: null, response };
  if (!hasRole(session, roles)) {
    return { session: null, response: NextResponse.json({ error: "Brak uprawnień." }, { status: 403 }) };
  }
  return { session, response: null };
}

export async function ensureOwnerAccount() {
  const supabase = getSupabaseServiceClient();
  const roleNames: RoleName[] = ["Owner", "Administrator", "Instruktor", "Użytkownik"];

  for (const name of roleNames) {
    await supabase.from("roles").upsert({ name, description: roleDescription(name) }, { onConflict: "name" });
  }

  const ownerLogin = process.env.OWNER_LOGIN || "ziomeczz";
  const ownerPassword = process.env.OWNER_PASSWORD || "ziomeczz";
  const { data: ownerRole, error: roleError } = await supabase.from("roles").select("id").eq("name", "Owner").single();
  if (roleError) throw roleError;

  const { data: existing, error: existingError } = await supabase
    .from("profiles")
    .select("id")
    .eq("login", ownerLogin)
    .maybeSingle();
  if (existingError) throw existingError;

  if (!existing) {
    const passwordHash = await bcrypt.hash(ownerPassword, 12);
    const { error } = await supabase.from("profiles").insert({
      login: ownerLogin,
      display_name: "Owner LSPD",
      password_hash: passwordHash,
      role_id: ownerRole.id,
      is_active: true
    });
    if (error) throw error;
  }
}

function roleDescription(role: RoleName) {
  const descriptions: Record<RoleName, string> = {
    Owner: "Pełny dostęp do platformy, administratorów, logów i statystyk systemowych.",
    Administrator: "Zarządzanie użytkownikami, treściami szkoleniowymi i wynikami.",
    Instruktor: "Dostęp instruktorski do kursów, quizów i statystyk grupowych.",
    Użytkownik: "Dostęp szkoleniowy do lekcji, fiszek, quizów i egzaminów próbnych."
  };
  return descriptions[role];
}
