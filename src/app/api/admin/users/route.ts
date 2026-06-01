import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/repositories";
import { getSupabaseServiceClient } from "@/lib/supabase";
import { createUserSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  const { response } = await requireRole(request, ["Owner", "Administrator"]);
  if (response) return response;
  try {
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, login, display_name, is_active, created_at, last_login_at, roles(name)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json(
      (data || []).map((row: any) => ({
        id: row.id,
        login: row.login,
        displayName: row.display_name,
        role: Array.isArray(row.roles) ? row.roles[0]?.name : row.roles?.name,
        isActive: row.is_active,
        createdAt: row.created_at,
        lastLoginAt: row.last_login_at
      }))
    );
  } catch (error) {
    return apiError(error, "Nie udało się pobrać użytkowników.");
  }
}

export async function POST(request: NextRequest) {
  const { session, response } = await requireRole(request, ["Owner", "Administrator"]);
  if (response) return response;
  const parsed = createUserSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Niepoprawne dane." }, { status: 400 });
  try {
    const supabase = getSupabaseServiceClient();
    const { data: role, error: roleError } = await supabase.from("roles").select("id").eq("name", parsed.data.role).single();
    if (roleError) throw roleError;
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const { data, error } = await supabase
      .from("profiles")
      .insert({
        login: parsed.data.login,
        display_name: parsed.data.displayName,
        password_hash: passwordHash,
        role_id: role.id,
        created_by: session.id,
        is_active: true
      })
      .select("id, login, display_name")
      .single();
    if (error) throw error;
    await supabase.from("activity_logs").insert({
      actor_id: session.id,
      action: "admin.user.created",
      entity_type: "profile",
      entity_id: data.id,
      metadata: { login: data.login, role: parsed.data.role }
    });
    return NextResponse.json({ user: data }, { status: 201 });
  } catch (error) {
    return apiError(error, "Nie udało się utworzyć użytkownika.");
  }
}
