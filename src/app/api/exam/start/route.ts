import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { apiError, getExamQuestions } from "@/lib/repositories";
import { examStartSchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  const { response } = await requireSession(request);
  if (response) return response;
  const parsed = examStartSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Wybierz poprawną liczbę pytań." }, { status: 400 });
  try {
    return NextResponse.json({ questions: await getExamQuestions(parsed.data.count) });
  } catch (error) {
    return apiError(error, "Nie udało się rozpocząć egzaminu.");
  }
}
