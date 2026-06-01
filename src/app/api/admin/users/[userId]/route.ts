import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/repositories";
import { getSupabaseServiceClient } from "@/lib/supabase";
import { resetPasswordSchema } from "@/lib/validations";

type RouteContext = {
  params: Promise<{ userId: string }>;
};

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { session, response } = await requireRole(request, ["Owner", "Administrator"]);
  if (response) return response;
  const parsed = resetPasswordSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Hasło musi mieć co najmniej 6 znaków." }, { status: 400 });
  try {
    const { userId } = await context.params;
    const supabase = getSupabaseServiceClient();
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const { error } = await supabase.from("profiles").update({ password_hash: passwordHash }).eq("id", userId);
    if (error) throw error;
    await supabase.from("activity_logs").insert({
      actor_id: session.id,
      action: "admin.user.password_reset",
      entity_type: "profile",
      entity_id: userId,
      metadata: {}
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error, "Nie udało się zresetować hasła.");
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const { session, response } = await requireRole(request, ["Owner", "Administrator"]);
  if (response) return response;
  try {
    const { userId } = await context.params;
    if (userId === session.id) return NextResponse.json({ error: "Nie możesz usunąć własnego konta." }, { status: 400 });
    const supabase = getSupabaseServiceClient();
    const { error } = await supabase.from("profiles").update({ is_active: false }).eq("id", userId);
    if (error) throw error;
    await supabase.from("activity_logs").insert({
      actor_id: session.id,
      action: "admin.user.deactivated",
      entity_type: "profile",
      entity_id: userId,
      metadata: {}
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error, "Nie udało się usunąć użytkownika.");
  }
}
