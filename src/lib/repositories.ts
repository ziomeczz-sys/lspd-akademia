import { NextResponse } from "next/server";
import { getSupabaseServiceClient } from "@/lib/supabase";
import type { AttemptResult, Course, ExamQuestion, Flashcard, Lesson, PlatformStats, Question, Quiz, SessionUser } from "@/types";

export function apiError(error: unknown, fallback = "Wystąpił błąd aplikacji.", status = 500) {
  const message = error instanceof Error ? error.message : fallback;
  return NextResponse.json({ error: message }, { status });
}

export function mapCourse(row: any): Course {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    level: row.level,
    accent: row.accent || "#0b3d91",
    sourceFile: row.source_file || ""
  };
}

export function mapLesson(row: any): Lesson {
  const course = Array.isArray(row.courses) ? row.courses[0] : row.courses;
  return {
    id: row.id,
    courseId: row.course_id,
    courseSlug: course?.slug,
    courseTitle: course?.title,
    title: row.title,
    slug: row.slug,
    orderIndex: row.order_index,
    content: row.content,
    highlights: Array.isArray(row.highlights) ? row.highlights : [],
    remember: Array.isArray(row.remember) ? row.remember : [],
    summary: row.summary || "",
    subsections: Array.isArray(row.subsections) ? row.subsections : [],
    estimatedMinutes: row.estimated_minutes || 8,
    completed: Boolean(row.completed)
  };
}

export function mapFlashcard(row: any): Flashcard {
  const course = Array.isArray(row.courses) ? row.courses[0] : row.courses;
  const lesson = Array.isArray(row.lessons) ? row.lessons[0] : row.lessons;
  return {
    id: row.id,
    courseId: row.course_id,
    lessonId: row.lesson_id,
    courseTitle: course?.title,
    lessonTitle: lesson?.title,
    front: row.front,
    back: row.back,
    difficulty: row.difficulty || 2,
    tags: Array.isArray(row.tags) ? row.tags : []
  };
}

export function mapQuestion(row: any, includeCorrect = true): Question {
  return {
    id: row.id,
    prompt: row.prompt,
    type: row.type,
    explanation: row.explanation || "",
    answers: (row.answers || [])
      .sort((a: any, b: any) => a.order_index - b.order_index)
      .map((answer: any) => ({
        id: answer.id,
        body: answer.body,
        isCorrect: includeCorrect ? Boolean(answer.is_correct) : undefined
      }))
  };
}

export function mapQuiz(row: any): Quiz {
  const course = Array.isArray(row.courses) ? row.courses[0] : row.courses;
  return {
    id: row.id,
    courseId: row.course_id,
    lessonId: row.lesson_id,
    title: row.title,
    description: row.description || "",
    courseTitle: course?.title,
    questions: (row.questions || [])
      .sort((a: any, b: any) => a.order_index - b.order_index)
      .map((question: any) => mapQuestion(question, false))
  };
}

export async function getCoursesForUser(user: SessionUser) {
  const supabase = getSupabaseServiceClient();
  const { data: courseRows, error } = await supabase
    .from("courses")
    .select("id, slug, title, description, level, accent, source_file")
    .order("created_at", { ascending: true });
  if (error) throw error;

  const { data: lessonRows, error: lessonError } = await supabase.from("lessons").select("id, course_id");
  if (lessonError) throw lessonError;

  const { data: progressRows, error: progressError } = await supabase
    .from("user_progress")
    .select("course_id, lesson_id, status")
    .eq("user_id", user.id);
  if (progressError) throw progressError;

  const { data: flashcards } = await supabase.from("flashcards").select("id, course_id");
  const { data: quizzes } = await supabase.from("quizzes").select("id, course_id");

  return (courseRows || []).map((row: any) => {
    const course = mapCourse(row);
    const lessons = (lessonRows || []).filter((lesson: any) => lesson.course_id === course.id);
    const completed = new Set(
      (progressRows || [])
        .filter((progress: any) => progress.course_id === course.id && progress.lesson_id && progress.status === "completed")
        .map((progress: any) => progress.lesson_id)
    );
    return {
      ...course,
      lessonsCount: lessons.length,
      flashcardsCount: (flashcards || []).filter((item: any) => item.course_id === course.id).length,
      quizzesCount: (quizzes || []).filter((item: any) => item.course_id === course.id).length,
      progress: lessons.length ? Math.round((completed.size / lessons.length) * 100) : 0
    };
  });
}

export async function getCourseDetail(slug: string, user: SessionUser) {
  const supabase = getSupabaseServiceClient();
  const { data: courseRow, error } = await supabase
    .from("courses")
    .select("id, slug, title, description, level, accent, source_file")
    .eq("slug", slug)
    .single();
  if (error) throw error;

  const { data: lessonRows, error: lessonError } = await supabase
    .from("lessons")
    .select("id, course_id, title, slug, order_index, content, highlights, remember, summary, subsections, estimated_minutes")
    .eq("course_id", courseRow.id)
    .order("order_index", { ascending: true });
  if (lessonError) throw lessonError;

  const { data: progressRows, error: progressError } = await supabase
    .from("user_progress")
    .select("lesson_id, status")
    .eq("user_id", user.id)
    .eq("course_id", courseRow.id);
  if (progressError) throw progressError;

  const completed = new Set((progressRows || []).filter((progress: any) => progress.status === "completed").map((progress: any) => progress.lesson_id));
  const lessons = (lessonRows || []).map((lesson: any) => mapLesson({ ...lesson, completed: completed.has(lesson.id) }));
  const course = mapCourse(courseRow);
  return {
    course: {
      ...course,
      lessonsCount: lessons.length,
      progress: lessons.length ? Math.round((completed.size / lessons.length) * 100) : 0
    },
    lessons
  };
}

export async function getLessonDetail(lessonId: string, user: SessionUser) {
  const supabase = getSupabaseServiceClient();
  const { data: lessonRow, error } = await supabase
    .from("lessons")
    .select("id, course_id, title, slug, order_index, content, highlights, remember, summary, subsections, estimated_minutes, courses(title, slug)")
    .eq("id", lessonId)
    .single();
  if (error) throw error;

  const { data: progress } = await supabase
    .from("user_progress")
    .select("status")
    .eq("user_id", user.id)
    .eq("lesson_id", lessonId)
    .maybeSingle();

  const { data: flashcards } = await supabase
    .from("flashcards")
    .select("id, course_id, lesson_id, front, back, difficulty, tags")
    .eq("lesson_id", lessonId)
    .limit(8);

  const { data: quizzes } = await supabase
    .from("quizzes")
    .select("id, title, description")
    .eq("lesson_id", lessonId)
    .limit(3);

  return {
    lesson: mapLesson({ ...lessonRow, completed: progress?.status === "completed" }),
    flashcards: (flashcards || []).map(mapFlashcard),
    quizzes: quizzes || []
  };
}

export async function markLessonCompleted(lessonId: string, user: SessionUser) {
  const supabase = getSupabaseServiceClient();
  const { data: lesson, error } = await supabase.from("lessons").select("course_id").eq("id", lessonId).single();
  if (error) throw error;
  const now = new Date().toISOString();
  const { data: existing, error: existingError } = await supabase
    .from("user_progress")
    .select("id")
    .eq("user_id", user.id)
    .eq("lesson_id", lessonId)
    .maybeSingle();
  if (existingError) throw existingError;

  const payload = {
    user_id: user.id,
    course_id: lesson.course_id,
    lesson_id: lessonId,
    status: "completed",
    score: 100,
    completed_at: now,
    updated_at: now
  };
  const progressQuery = existing
    ? supabase.from("user_progress").update(payload).eq("id", existing.id)
    : supabase.from("user_progress").insert(payload);
  const { error: progressError } = await progressQuery;
  if (progressError) throw progressError;
  await supabase.from("activity_logs").insert({
    actor_id: user.id,
    action: "lesson.completed",
    entity_type: "lesson",
    entity_id: lessonId,
    metadata: { course_id: lesson.course_id }
  });
}

export async function getFlashcards(courseSlug?: string) {
  const supabase = getSupabaseServiceClient();
  let query = supabase
    .from("flashcards")
    .select("id, course_id, lesson_id, front, back, difficulty, tags, courses(title, slug), lessons(title)")
    .order("created_at", { ascending: true });
  if (courseSlug) {
    const { data: course } = await supabase.from("courses").select("id").eq("slug", courseSlug).single();
    if (course?.id) query = query.eq("course_id", course.id);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(mapFlashcard);
}

export async function getQuizzes() {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from("quizzes")
    .select("id, course_id, lesson_id, title, description, courses(title), questions(id, prompt, type, explanation, order_index, answers(id, body, is_correct, order_index))")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data || []).map(mapQuiz);
}

export async function scoreQuestions(questionIds: string[], selectedAnswers: Record<string, string[]>) {
  if (!questionIds.length) {
    return { score: 0, correctCount: 0, totalQuestions: 0, wrongAnswers: [], quizIds: [], primaryCourseId: null };
  }

  const supabase = getSupabaseServiceClient();
  const { data: questions, error } = await supabase
    .from("questions")
    .select("id, prompt, explanation, quiz_id, quizzes(course_id, lesson_id), answers(id, body, is_correct)")
    .in("id", questionIds);
  if (error) throw error;

  let correctCount = 0;
  const wrongAnswers: AttemptResult["wrongAnswers"] = [];
  const answerResults: NonNullable<AttemptResult["answerResults"]> = {};
  const quizIds = new Set<string>();
  let primaryCourseId: string | null = null;

  for (const question of questions || []) {
    quizIds.add(question.quiz_id);
    const quiz = Array.isArray(question.quizzes) ? question.quizzes[0] : question.quizzes;
    primaryCourseId ||= quiz?.course_id || null;
    const correct = (question.answers || []).filter((answer: any) => answer.is_correct);
    const selected = new Set(selectedAnswers[question.id] || []);
    const correctIds = new Set(correct.map((answer: any) => answer.id));
    const isCorrect = selected.size === correctIds.size && [...selected].every((answerId) => correctIds.has(answerId));
    answerResults[question.id] = {
      selectedIds: [...selected],
      correctIds: [...correctIds]
    };

    if (isCorrect) {
      correctCount += 1;
    } else {
      wrongAnswers.push({
        question: question.prompt,
        selected: (question.answers || []).filter((answer: any) => selected.has(answer.id)).map((answer: any) => answer.body),
        correct: correct.map((answer: any) => answer.body),
        explanation: question.explanation || "Wróć do lekcji powiązanej z tym pytaniem i przećwicz najważniejsze pojęcia."
      });
    }
  }

  const totalQuestions = (questions || []).length;
  const score = totalQuestions ? Math.round((correctCount / totalQuestions) * 100) : 0;
  return { score, correctCount, totalQuestions, answerResults, wrongAnswers, quizIds: [...quizIds], primaryCourseId };
}

export async function saveQuizProgress(user: SessionUser, quizId: string, score: number) {
  const supabase = getSupabaseServiceClient();
  const { data: quiz, error } = await supabase.from("quizzes").select("course_id").eq("id", quizId).single();
  if (error) throw error;
  const now = new Date().toISOString();
  const { data: existing, error: existingError } = await supabase
    .from("user_progress")
    .select("id")
    .eq("user_id", user.id)
    .eq("quiz_id", quizId)
    .maybeSingle();
  if (existingError) throw existingError;

  const payload = {
    user_id: user.id,
    course_id: quiz.course_id,
    quiz_id: quizId,
    status: "completed",
    score,
    completed_at: now,
    updated_at: now
  };
  const progressQuery = existing
    ? supabase.from("user_progress").update(payload).eq("id", existing.id)
    : supabase.from("user_progress").insert(payload);
  const { error: progressError } = await progressQuery;
  if (progressError) throw progressError;
}

export async function getExamQuestions(count: number): Promise<ExamQuestion[]> {
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from("questions")
    .select("id, prompt, type, explanation, answers(id, body, order_index)")
    .limit(300);
  if (error) throw error;
  return shuffle(data || [])
    .slice(0, count)
    .map((question: any) => ({
      id: question.id,
      prompt: question.prompt,
      type: question.type,
      explanation: question.explanation || "",
      answers: (question.answers || [])
        .sort((a: any, b: any) => a.order_index - b.order_index)
        .map((answer: any) => ({ id: answer.id, body: answer.body }))
    }));
}

export async function saveExamAttempt(user: SessionUser, result: AttemptResult, questionIds: string[], answers: Record<string, string[]>) {
  const supabase = getSupabaseServiceClient();
  const recommendations = result.wrongAnswers.length
    ? Array.from(new Set(result.wrongAnswers.slice(0, 5).map((item) => `Powtórz: ${item.question.slice(0, 90)}`)))
    : ["Wynik jest bardzo dobry. Utrwal procedury przez tryb losowania fiszek."];
  const { error } = await supabase.from("exam_attempts").insert({
    user_id: user.id,
    mode: result.totalQuestions,
    score: result.score,
    correct_count: result.correctCount,
    total_questions: result.totalQuestions,
    duration_seconds: result.durationSeconds,
    answers: { questionIds, answers, wrongAnswers: result.wrongAnswers },
    recommendations
  });
  if (error) throw error;
  return recommendations;
}

export async function getDashboard(user: SessionUser) {
  const supabase = getSupabaseServiceClient();
  const courses = await getCoursesForUser(user);
  const { data: lastProgress } = await supabase
    .from("user_progress")
    .select("lesson_id, updated_at, lessons(id, course_id, title, slug, order_index, content, highlights, remember, summary, subsections, estimated_minutes, courses(title, slug))")
    .eq("user_id", user.id)
    .not("lesson_id", "is", null)
    .order("updated_at", { ascending: false })
    .limit(5);

  const lastLessons = (lastProgress || []).map((progress: any) => mapLesson(progress.lessons)).filter(Boolean);
  const { data: quizProgress } = await supabase
    .from("user_progress")
    .select("score")
    .eq("user_id", user.id)
    .not("quiz_id", "is", null)
    .eq("status", "completed");
  const { data: flashcards } = await supabase.from("flashcards").select("id");
  const { data: attempts } = await supabase.from("exam_attempts").select("score, duration_seconds").eq("user_id", user.id);

  const scores = [...(quizProgress || []).map((row: any) => Number(row.score || 0)), ...(attempts || []).map((row: any) => Number(row.score || 0))];
  const averageScore = scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : 0;
  const continueLesson = lastLessons.find((lesson) => !lesson.completed) || lastLessons[0] || null;

  return {
    courses,
    lastLessons,
    quizzesSolved: (quizProgress || []).length,
    flashcardsCount: (flashcards || []).length,
    averageScore,
    studyTimeSeconds: (attempts || []).reduce((sum: number, row: any) => sum + Number(row.duration_seconds || 0), 0),
    continueLesson
  };
}

export async function getPlatformStats(user: SessionUser): Promise<PlatformStats> {
  const supabase = getSupabaseServiceClient();
  const { data: attempts } = await supabase
    .from("exam_attempts")
    .select("score, duration_seconds, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });
  const { data: progress } = await supabase
    .from("user_progress")
    .select("score, status, completed_at, lessons(title), courses(title)")
    .eq("user_id", user.id);

  const accuracy = (attempts || []).map((attempt: any, index: number) => ({
    label: `Egz. ${index + 1}`,
    value: Number(attempt.score || 0)
  }));
  const studyTime = (attempts || []).map((attempt: any, index: number) => ({
    label: `Sesja ${index + 1}`,
    minutes: Math.round(Number(attempt.duration_seconds || 0) / 60)
  }));
  const completedByCourse = new Map<string, number>();
  for (const item of progress || []) {
    if (item.status !== "completed") continue;
    const course = Array.isArray(item.courses) ? item.courses[0] : item.courses;
    const label = course?.title || "Kurs";
    completedByCourse.set(label, (completedByCourse.get(label) || 0) + 1);
  }
  const difficultSections = (progress || [])
    .filter((item: any) => Number(item.score || 100) < 75)
    .slice(0, 8)
    .map((item: any) => {
      const lesson = Array.isArray(item.lessons) ? item.lessons[0] : item.lessons;
      return { label: lesson?.title || "Quiz", score: Number(item.score || 0) };
    });

  return {
    accuracy: accuracy.length ? accuracy : [{ label: "Start", value: 0 }],
    studyTime: studyTime.length ? studyTime : [{ label: "Start", minutes: 0 }],
    completedLessons: [...completedByCourse.entries()].map(([label, completed]) => ({ label, completed })),
    difficultSections: difficultSections.length ? difficultSections : [{ label: "Brak trudnych działów", score: 100 }]
  };
}

export function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}
