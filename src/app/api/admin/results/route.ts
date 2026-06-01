import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/repositories";
import { getSupabaseServiceClient } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const { response } = await requireRole(request, ["Owner", "Administrator"]);
  if (response) return response;
  try {
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from("exam_attempts")
      .select("id, score, correct_count, total_questions, duration_seconds, created_at, profiles(login, display_name)")
      .order("created_at", { ascending: false })
      .limit(80);
    if (error) throw error;
    return NextResponse.json(
      (data || []).map((row: any) => {
        const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        return {
          id: row.id,
          user: profile?.display_name || profile?.login || "Użytkownik",
          score: row.score,
          correctCount: row.correct_count,
          totalQuestions: row.total_questions,
          durationSeconds: row.duration_seconds,
          createdAt: row.created_at
        };
      })
    );
  } catch (error) {
    return apiError(error, "Nie udało się pobrać wyników.");
  }
}
