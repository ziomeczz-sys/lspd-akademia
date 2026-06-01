"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import type { Course, Lesson } from "@/types";

async function fetchCourse(slug: string): Promise<{ course: Course; lessons: Lesson[] }> {
  const response = await fetch(`/api/courses/${slug}`);
  if (!response.ok) throw new Error("Nie udało się pobrać kursu.");
  return response.json();
}

export function CourseDetailClient({ slug }: { slug: string }) {
  const [query, setQuery] = React.useState("");
  const { data, isLoading } = useQuery({ queryKey: ["course", slug], queryFn: () => fetchCourse(slug) });
  const lessons = (data?.lessons || []).filter((lesson) => `${lesson.title} ${lesson.summary}`.toLowerCase().includes(query.toLowerCase()));

  if (isLoading || !data) return <Skeleton className="h-[520px] w-full" />;

  return (
    <div className="space-y-6">
      <section className="rounded-lg border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-3xl">
            <Badge variant="accent">{data.course.level}</Badge>
            <h1 className="mt-3 text-3xl font-bold tracking-normal">{data.course.title}</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{data.course.description}</p>
          </div>
          <div className="min-w-56 space-y-2">
            <div className="flex justify-between text-sm">
              <span>Ukończenie</span>
              <span className="font-bold">{data.course.progress}%</span>
            </div>
            <Progress value={data.course.progress || 0} />
          </div>
        </div>
      </section>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Szukaj lekcji" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>

      <div className="grid gap-3">
        {lessons.map((lesson) => (
          <Link key={lesson.id} href={`/lessons/${lesson.id}`} className="block">
            <Card className="transition-colors hover:bg-muted/45">
              <CardHeader className="flex-row items-start justify-between gap-4 space-y-0 p-5">
                <div className="min-w-0">
                  <div className="mb-2 flex items-center gap-2">
                    <Badge variant={lesson.completed ? "default" : "outline"}>{lesson.completed ? "ukończono" : `Lekcja ${lesson.orderIndex}`}</Badge>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="size-3" />
                      {lesson.estimatedMinutes} min
                    </span>
                  </div>
                  <CardTitle className="text-base">{lesson.title}</CardTitle>
                  <CardDescription className="mt-2 line-clamp-2">{lesson.summary}</CardDescription>
                </div>
                {lesson.completed ? <CheckCircle2 className="size-5 shrink-0 text-primary" /> : null}
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
