import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { apiError, getLessonDetail, markLessonCompleted } from "@/lib/repositories";

type RouteContext = {
  params: Promise<{ lessonId: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const { session, response } = await requireSession(request);
  if (response) return response;
  try {
    const { lessonId } = await context.params;
    return NextResponse.json(await getLessonDetail(lessonId, session));
  } catch (error) {
    return apiError(error, "Nie udało się pobrać lekcji.");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { session, response } = await requireSession(request);
  if (response) return response;
  try {
    const { lessonId } = await context.params;
    await markLessonCompleted(lessonId, session);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error, "Nie udało się oznaczyć lekcji jako ukończonej.");
  }
}
