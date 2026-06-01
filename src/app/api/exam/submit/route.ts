import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { apiError, saveExamAttempt, scoreQuestions } from "@/lib/repositories";
import { examSubmitSchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  const { session, response } = await requireSession(request);
  if (response) return response;
  const parsed = examSubmitSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Niepoprawne dane egzaminu." }, { status: 400 });
  try {
    const scored = await scoreQuestions(parsed.data.questionIds, parsed.data.answers);
    const recommendations = await saveExamAttempt(
      session,
      { ...scored, durationSeconds: parsed.data.durationSeconds, recommendations: [] },
      parsed.data.questionIds,
      parsed.data.answers
    );
    return NextResponse.json({ ...scored, durationSeconds: parsed.data.durationSeconds, recommendations });
  } catch (error) {
    return apiError(error, "Nie udało się zakończyć egzaminu.");
  }
}
