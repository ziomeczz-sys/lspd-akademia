import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { apiError } from "@/lib/repositories";
import { getSupabaseServiceClient } from "@/lib/supabase";
import { contentCreateSchema } from "@/lib/validations";

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function POST(request: NextRequest) {
  const { session, response } = await requireRole(request, ["Owner", "Administrator"]);
  if (response) return response;
  const parsed = contentCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Niepoprawne dane." }, { status: 400 });
  try {
    const supabase = getSupabaseServiceClient();
    let payload: any;
    let table = "";

    if (parsed.data.type === "course") {
      table = "courses";
      payload = {
        title: parsed.data.title,
        slug: parsed.data.slug,
        description: parsed.data.description,
        level: parsed.data.level,
        accent: "#0b3d91",
        source_file: "admin"
      };
    }

    if (parsed.data.type === "lesson") {
      table = "lessons";
      const { count } = await supabase.from("lessons").select("id", { count: "exact", head: true }).eq("course_id", parsed.data.courseId);
      payload = {
        course_id: parsed.data.courseId,
        title: parsed.data.title,
        slug: slugify(parsed.data.title),
        order_index: (count || 0) + 1,
        content: parsed.data.content,
        highlights: [],
        remember: [],
        summary: parsed.data.summary,
        subsections: [],
        estimated_minutes: Math.max(5, Math.round(parsed.data.content.length / 900))
      };
    }

    if (parsed.data.type === "flashcard") {
      table = "flashcards";
      payload = {
        course_id: parsed.data.courseId,
        lesson_id: parsed.data.lessonId || null,
        front: parsed.data.front,
        back: parsed.data.back,
        difficulty: 2,
        tags: parsed.data.tags
      };
    }

    if (parsed.data.type === "quiz") {
      table = "quizzes";
      payload = {
        course_id: parsed.data.courseId,
        lesson_id: parsed.data.lessonId || null,
        title: parsed.data.title,
        description: parsed.data.description,
        kind: "lesson"
      };
    }

    const { data, error } = await supabase.from(table).insert(payload).select("id").single();
    if (error) throw error;
    await supabase.from("activity_logs").insert({
      actor_id: session.id,
      action: `admin.content.${parsed.data.type}.created`,
      entity_type: parsed.data.type,
      entity_id: data.id,
      metadata: payload
    });
    return NextResponse.json({ id: data.id }, { status: 201 });
  } catch (error) {
    return apiError(error, "Nie udało się zapisać treści.");
  }
}
