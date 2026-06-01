"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { BookOpen, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import type { Course } from "@/types";

async function fetchCourses(): Promise<Course[]> {
  const response = await fetch("/api/courses");
  if (!response.ok) throw new Error("Nie udało się pobrać kursów.");
  return response.json();
}

export function CourseListClient() {
  const [query, setQuery] = React.useState("");
  const { data, isLoading } = useQuery({ queryKey: ["courses"], queryFn: fetchCourses });
  const courses = (data || []).filter((course) => `${course.title} ${course.description}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase text-primary">Katalog materiałów</p>
          <h1 className="mt-1 text-3xl font-bold tracking-normal">Kursy LSPD</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">BASIC prowadzi przez procedurę zatrzymania, a BASIC+ porządkuje SOP, kody radiowe i działania jednostki.</p>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Szukaj lekcji i kursów" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {courses.map((course, index) => (
            <motion.div key={course.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.06 }}>
              <Card className="h-full overflow-hidden">
                <div className="h-2" style={{ backgroundColor: course.accent }} />
                <CardHeader>
                  <div className="flex items-center justify-between gap-3">
                    <Badge variant="accent">{course.level}</Badge>
                    <span className="text-sm font-semibold">{course.progress || 0}%</span>
                  </div>
                  <CardTitle className="text-2xl">{course.title}</CardTitle>
                  <CardDescription>{course.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <Progress value={course.progress || 0} />
                  <div className="grid grid-cols-3 gap-3 text-center text-sm">
                    <div className="rounded-md bg-muted p-3">
                      <p className="font-bold">{course.lessonsCount}</p>
                      <p className="text-xs text-muted-foreground">lekcji</p>
                    </div>
                    <div className="rounded-md bg-muted p-3">
                      <p className="font-bold">{course.flashcardsCount}</p>
                      <p className="text-xs text-muted-foreground">fiszek</p>
                    </div>
                    <div className="rounded-md bg-muted p-3">
                      <p className="font-bold">{course.quizzesCount}</p>
                      <p className="text-xs text-muted-foreground">quizów</p>
                    </div>
                  </div>
                  <Button asChild className="w-full">
                    <Link href={`/courses/${course.slug}`}>
                      <BookOpen className="size-4" />
                      Otwórz kurs
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
