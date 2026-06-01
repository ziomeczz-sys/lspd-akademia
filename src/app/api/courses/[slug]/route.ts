import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { apiError, getCourseDetail } from "@/lib/repositories";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const { session, response } = await requireSession(request);
  if (response) return response;
  try {
    const { slug } = await context.params;
    return NextResponse.json(await getCourseDetail(slug, session));
  } catch (error) {
    return apiError(error, "Nie udało się pobrać kursu.");
  }
}
