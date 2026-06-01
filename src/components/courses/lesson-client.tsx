"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowLeft, Brain, Check, Lightbulb, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { Flashcard, Lesson } from "@/types";

async function fetchLesson(lessonId: string): Promise<{ lesson: Lesson; flashcards: Flashcard[]; quizzes: Array<{ id: string; title: string }> }> {
  const response = await fetch(`/api/lessons/${lessonId}`);
  if (!response.ok) throw new Error("Nie udało się pobrać lekcji.");
  return response.json();
}

export function LessonClient({ lessonId }: { lessonId: string }) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["lesson", lessonId], queryFn: () => fetchLesson(lessonId) });
  const complete = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/lessons/${lessonId}`, { method: "PATCH" });
      if (!response.ok) throw new Error("Nie udało się oznaczyć lekcji.");
    },
    onSuccess: () => {
      toast.success("Lekcja oznaczona jako ukończona.");
      queryClient.invalidateQueries({ queryKey: ["lesson", lessonId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    }
  });

  if (isLoading || !data) return <Skeleton className="h-[640px] w-full" />;
  const { lesson } = data;

  return (
    <article className="mx-auto max-w-5xl space-y-5">
      <Button variant="ghost" asChild>
        <Link href={lesson.courseSlug ? `/courses/${lesson.courseSlug}` : "/courses"}>
          <ArrowLeft className="size-4" />
          Wróć do kursu
        </Link>
      </Button>

      <motion.header initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="rounded-lg border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <Badge variant="accent">{lesson.courseTitle || "Kurs LSPD"}</Badge>
            <h1 className="mt-3 text-3xl font-bold tracking-normal">{lesson.title}</h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">{lesson.summary}</p>
          </div>
          <Button onClick={() => complete.mutate()} disabled={lesson.completed || complete.isPending}>
            <Check className="size-4" />
            {lesson.completed ? "Ukończono" : "Oznacz ukończenie"}
          </Button>
        </div>
      </motion.header>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Treść lekcji</CardTitle>
            </CardHeader>
            <CardContent className="prose prose-slate max-w-none dark:prose-invert">
              {lesson.content.split(/\n{2,}/).map((paragraph, index) => (
                <p key={index} className="whitespace-pre-line text-sm leading-7">
                  {paragraph.trim()}
                </p>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Podrozdziały</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              {lesson.subsections.length ? (
                lesson.subsections.map((section, index) => (
                  <div key={`${section.title}-${index}`} className="rounded-md border p-4">
                    <h3 className="text-sm font-semibold">{section.title}</h3>
                    <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">{section.body}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">Ta lekcja jest krótkim działem proceduralnym bez dodatkowych podrozdziałów.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Lightbulb className="size-4 text-police-gold" />
                Ważne informacje
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {lesson.highlights.map((item, index) => (
                <div key={index} className="rounded-md bg-police-gold/15 p-3 text-sm">
                  {item}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ListChecks className="size-4 text-primary" />
                Zapamiętaj
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {lesson.remember.map((item, index) => (
                <p key={index} className="rounded-md border p-3 text-sm">
                  {item}
                </p>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Brain className="size-4 text-accent" />
                Fiszki z lekcji
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.flashcards.map((card) => (
                <div key={card.id} className="rounded-md bg-muted p-3 text-sm">
                  <p className="font-semibold">{card.front}</p>
                  <p className="mt-1 text-muted-foreground">{card.back}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </aside>
      </div>
    </article>
  );
}
