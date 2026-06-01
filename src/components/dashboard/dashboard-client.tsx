"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { BookOpen, Brain, CheckCircle2, Clock, Play, Target } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { MetricCard } from "@/components/shared/metric-card";
import { formatPercent, secondsToTime } from "@/lib/utils";
import type { DashboardData } from "@/types";

async function fetchDashboard(): Promise<DashboardData> {
  const response = await fetch("/api/dashboard", { credentials: "same-origin" });
  if (response.status === 401) throw new Error("SESSION_EXPIRED");
  if (!response.ok) throw new Error("Nie udało się pobrać dashboardu.");
  return response.json();
}

export function DashboardClient() {
  const router = useRouter();
  const { data, isLoading, isError, error } = useQuery({ queryKey: ["dashboard"], queryFn: fetchDashboard, retry: false });

  React.useEffect(() => {
    if (isError && error instanceof Error && error.message === "SESSION_EXPIRED") {
      router.replace("/login?next=/");
    }
  }, [error, isError, router]);

  if (isLoading || (!data && !isError)) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40 w-full" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        Nie udało się załadować dashboardu. Odśwież stronę lub zaloguj się ponownie.
      </div>
    );
  }

  const chartData = data.courses.map((course) => ({ name: course.level, progress: course.progress || 0 }));

  return (
    <div className="space-y-6">
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="overflow-hidden rounded-lg border bg-police-navy text-white shadow-panel"
      >
        <div className="police-grid flex flex-col gap-5 p-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase text-cyan-100">Centrum szkoleniowe LSPD</p>
            <h1 className="mt-2 text-3xl font-bold tracking-normal md:text-4xl">Nauka procedur, quizy i egzaminy próbne w jednym miejscu.</h1>
            <p className="mt-3 text-sm leading-6 text-blue-100">
              Śledź postęp w BASIC i BASIC+, wracaj do ostatnich lekcji i trenuj pytania egzaminacyjne z materiałów LSPD.
            </p>
          </div>
          <Button asChild size="lg" className="bg-white text-police-navy hover:bg-blue-50">
            <Link href={data.continueLesson ? `/lessons/${data.continueLesson.id}` : "/courses"}>
              <Play className="size-4" />
              Kontynuuj naukę
            </Link>
          </Button>
        </div>
      </motion.section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Rozwiązane quizy" value={data.quizzesSolved} description="Ukończone podejścia szkoleniowe" icon={CheckCircle2} tone="cyan" />
        <MetricCard title="Fiszki w bazie" value={data.flashcardsCount} description="Materiał do nauki i powtórek" icon={Brain} tone="gold" />
        <MetricCard title="Średnia skuteczność" value={formatPercent(data.averageScore)} description="Quizy i egzaminy próbne" icon={Target} tone="blue" />
        <MetricCard title="Czas egzaminów" value={secondsToTime(data.studyTimeSeconds)} description="Suma zapisanych podejść" icon={Clock} tone="red" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle>Postęp kursów</CardTitle>
            <CardDescription>BASIC i BASIC+ liczone po ukończonych lekcjach.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {data.courses.map((course) => (
              <div key={course.id} className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{course.title}</p>
                    <p className="text-xs text-muted-foreground">{course.lessonsCount} lekcji</p>
                  </div>
                  <span className="text-sm font-bold">{formatPercent(course.progress || 0)}</span>
                </div>
                <Progress value={course.progress || 0} />
              </div>
            ))}
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="progress" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0b3d91" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#0b3d91" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Area type="monotone" dataKey="progress" stroke="#0b3d91" fill="url(#progress)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ostatnie lekcje</CardTitle>
            <CardDescription>Szybki powrót do niedawno odwiedzonych działów.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.lastLessons.length ? (
              data.lastLessons.map((lesson) => (
                <Link
                  key={lesson.id}
                  href={`/lessons/${lesson.id}`}
                  className="flex items-center justify-between gap-4 rounded-md border p-3 transition-colors hover:bg-muted"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{lesson.title}</span>
                    <span className="text-xs text-muted-foreground">{lesson.courseTitle || "Kurs LSPD"}</span>
                  </span>
                  <BookOpen className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              ))
            ) : (
              <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                Zacznij od pierwszej lekcji BASIC, a tutaj pojawi się historia nauki.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
