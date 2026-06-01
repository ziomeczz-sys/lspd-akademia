import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/repositories";
import { getSupabaseServiceClient } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const { response } = await requireRole(request, ["Owner"]);
  if (response) return response;
  try {
    const supabase = getSupabaseServiceClient();
    const [profiles, courses, lessons, attempts, logs, roles] = await Promise.all([
      supabase.from("profiles").select("id, is_active, roles(name)"),
      supabase.from("courses").select("id"),
      supabase.from("lessons").select("id"),
      supabase.from("exam_attempts").select("score"),
      supabase.from("activity_logs").select("id, action, entity_type, metadata, created_at, profiles(login, display_name)").order("created_at", { ascending: false }).limit(40),
      supabase.from("roles").select("id, name, profiles(id)")
    ]);

    for (const result of [profiles, courses, lessons, attempts, logs, roles]) {
      if (result.error) throw result.error;
    }

    const scores = (attempts.data || []).map((row: any) => Number(row.score || 0));
    return NextResponse.json({
      totals: {
        users: profiles.data?.length || 0,
        activeUsers: (profiles.data || []).filter((row: any) => row.is_active).length,
        courses: courses.data?.length || 0,
        lessons: lessons.data?.length || 0,
        attempts: attempts.data?.length || 0,
        averageScore: scores.length ? Math.round(scores.reduce((sum: number, score: number) => sum + score, 0) / scores.length) : 0
      },
      roleDistribution: (roles.data || []).map((role: any) => ({
        role: role.name,
        count: role.profiles?.length || 0
      })),
      logs: (logs.data || []).map((log: any) => {
        const profile = Array.isArray(log.profiles) ? log.profiles[0] : log.profiles;
        return {
          id: log.id,
          actor: profile?.display_name || profile?.login || "System",
          action: log.action,
          entityType: log.entity_type,
          metadata: log.metadata,
          createdAt: log.created_at
        };
      })
    });
  } catch (error) {
    return apiError(error, "Nie udało się pobrać panelu ownera.");
  }
}
