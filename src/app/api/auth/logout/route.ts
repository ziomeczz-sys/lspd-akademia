import { NextRequest } from "next/server";
import { clearSessionResponse, getSessionFromRequest } from "@/lib/auth";
import { getSupabaseServiceClient, isSupabaseConfigured } from "@/lib/supabase";

export async function POST(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (session && isSupabaseConfigured()) {
    const supabase = getSupabaseServiceClient();
    await supabase.from("activity_logs").insert({
      actor_id: session.id,
      action: "auth.logout",
      entity_type: "profile",
      entity_id: session.id,
      metadata: { login: session.login }
    });
  }
  return clearSessionResponse();
}
