import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { apiError, saveQuizProgress, scoreQuestions } from "@/lib/repositories";
import { getSupabaseServiceClient } from "@/lib/supabase";
import { quizSubmitSchema } from "@/lib/validations";

type RouteContext = {
  params: Promise<{ quizId: string }>;
};

export async function POST(request: NextRequest, context: RouteContext) {
  const { session, response } = await requireSession(request);
  if (response) return response;
  const parsed = quizSubmitSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Niepoprawne odpowiedzi." }, { status: 400 });
  try {
    const { quizId } = await context.params;
    const supabase = getSupabaseServiceClient();
    const { data: questions, error } = await supabase.from("questions").select("id").eq("quiz_id", quizId);
    if (error) throw error;
    const result = await scoreQuestions((questions || []).map((question: any) => question.id), parsed.data.answers);
    await saveQuizProgress(session, quizId, result.score);
    return NextResponse.json(result);
  } catch (error) {
    return apiError(error, "Nie udało się sprawdzić quizu.");
  }
}
