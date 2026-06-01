import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { apiError, getPlatformStats } from "@/lib/repositories";

export async function GET(request: NextRequest) {
  const { session, response } = await requireSession(request);
  if (response) return response;
  try {
    return NextResponse.json(await getPlatformStats(session));
  } catch (error) {
    return apiError(error, "Nie udało się pobrać statystyk.");
  }
}
