import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { apiError, getQuizzes } from "@/lib/repositories";

export async function GET(request: NextRequest) {
  const { response } = await requireSession(request);
  if (response) return response;
  try {
    return NextResponse.json(await getQuizzes());
  } catch (error) {
    return apiError(error, "Nie udało się pobrać quizów.");
  }
}
