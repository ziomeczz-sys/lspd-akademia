import { z } from "zod";

export const loginSchema = z.object({
  login: z.string().min(3, "Login jest za krótki").max(64).trim(),
  password: z.string().min(3, "Hasło jest za krótkie").max(128)
});

export const createUserSchema = z.object({
  login: z.string().min(3).max(64).regex(/^[a-zA-Z0-9_.-]+$/, "Użyj liter, cyfr, kropek, myślników lub podkreśleń"),
  displayName: z.string().min(3).max(120),
  password: z.string().min(6).max(128),
  role: z.enum(["Administrator", "Instruktor", "Użytkownik"])
});

export const resetPasswordSchema = z.object({
  password: z.string().min(6).max(128)
});

export const courseCreateSchema = z.object({
  type: z.literal("course"),
  title: z.string().min(3).max(120),
  slug: z.string().min(3).max(80).regex(/^[a-z0-9-]+$/),
  description: z.string().min(10).max(500),
  level: z.string().min(2).max(40)
});

export const lessonCreateSchema = z.object({
  type: z.literal("lesson"),
  courseId: z.string().uuid(),
  title: z.string().min(3).max(160),
  content: z.string().min(20),
  summary: z.string().min(10).max(700)
});

export const flashcardCreateSchema = z.object({
  type: z.literal("flashcard"),
  courseId: z.string().uuid(),
  lessonId: z.string().uuid().optional().nullable(),
  front: z.string().min(8).max(300),
  back: z.string().min(8).max(1000),
  tags: z.array(z.string().min(1).max(30)).default([])
});

export const quizCreateSchema = z.object({
  type: z.literal("quiz"),
  courseId: z.string().uuid(),
  lessonId: z.string().uuid().optional().nullable(),
  title: z.string().min(3).max(160),
  description: z.string().min(10).max(400)
});

export const contentCreateSchema = z.discriminatedUnion("type", [
  courseCreateSchema,
  lessonCreateSchema,
  flashcardCreateSchema,
  quizCreateSchema
]);

export const quizSubmitSchema = z.object({
  answers: z.record(z.array(z.string().uuid()))
});

export const examStartSchema = z.object({
  count: z.union([z.literal(25), z.literal(50), z.literal(100)])
});

export const examSubmitSchema = z.object({
  durationSeconds: z.number().int().min(1).max(24 * 60 * 60),
  questionIds: z.array(z.string().uuid()).min(1).max(100),
  answers: z.record(z.array(z.string().uuid()))
});
