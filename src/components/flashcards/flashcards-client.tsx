"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, RotateCcw, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAppStore } from "@/store/app-store";
import type { Flashcard } from "@/types";

async function fetchFlashcards(): Promise<Flashcard[]> {
  const response = await fetch("/api/flashcards");
  if (!response.ok) throw new Error("Nie udało się pobrać fiszek.");
  return response.json();
}

function shuffled<T>(items: T[]) {
  return [...items].sort(() => Math.random() - 0.5);
}

export function FlashcardsClient() {
  const { flashcardMode, setFlashcardMode } = useAppStore();
  const [course, setCourse] = React.useState("all");
  const [index, setIndex] = React.useState(0);
  const [flipped, setFlipped] = React.useState(false);
  const [randomSeed, setRandomSeed] = React.useState(0);
  const { data, isLoading } = useQuery({ queryKey: ["flashcards"], queryFn: fetchFlashcards });

  const courses = Array.from(new Set((data || []).map((card) => card.courseTitle || "Kurs")));
  const filtered = React.useMemo(() => {
    void randomSeed;
    const base = (data || []).filter((card) => course === "all" || card.courseTitle === course);
    return flashcardMode === "random" ? shuffled(base) : base;
  }, [course, data, flashcardMode, randomSeed]);
  const card = filtered[index] || filtered[0];
  const progress = filtered.length ? ((index + 1) / filtered.length) * 100 : 0;

  React.useEffect(() => {
    setIndex(0);
    setFlipped(false);
  }, [course, flashcardMode]);

  if (isLoading || !data) return <Skeleton className="h-[560px] w-full" />;

  function next() {
    setFlipped(false);
    setIndex((current) => Math.min(filtered.length - 1, current + 1));
  }

  function previous() {
    setFlipped(false);
    setIndex((current) => Math.max(0, current - 1));
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase text-primary">Powtórki aktywne</p>
          <h1 className="mt-1 text-3xl font-bold tracking-normal">Fiszki LSPD</h1>
          <p className="mt-2 text-sm text-muted-foreground">Tryb nauki pokazuje materiał po kolei, powtórka sprzyja utrwalaniu, a losowanie miesza bazę pytań.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select value={course} onChange={(event) => setCourse(event.target.value)}>
            <option value="all">Wszystkie kursy</option>
            {courses.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
          <Button variant="outline" onClick={() => setRandomSeed((value) => value + 1)}>
            <Shuffle className="size-4" />
            Wymieszaj
          </Button>
        </div>
      </div>

      <Tabs defaultValue={flashcardMode} value={flashcardMode} onValueChange={(value) => setFlashcardMode(value as typeof flashcardMode)}>
        <TabsList>
          <TabsTrigger value="learn">Nauka</TabsTrigger>
          <TabsTrigger value="review">Powtórka</TabsTrigger>
          <TabsTrigger value="random">Losowanie</TabsTrigger>
        </TabsList>
      </Tabs>

      <Progress value={progress} />

      {card ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
          <button className="block text-left" onClick={() => setFlipped((value) => !value)} aria-label="Odwróć fiszkę">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${card.id}-${flipped ? "back" : "front"}`}
                initial={{ opacity: 0, rotateX: 12 }}
                animate={{ opacity: 1, rotateX: 0 }}
                exit={{ opacity: 0, rotateX: -12 }}
                transition={{ duration: 0.22 }}
              >
                <Card className="min-h-[360px] border-2">
                  <CardHeader>
                    <CardTitle>{flipped ? "Odpowiedź" : "Pytanie"}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex min-h-[250px] items-center justify-center">
                    <p className="text-center text-2xl font-bold leading-9 tracking-normal">{flipped ? card.back : card.front}</p>
                  </CardContent>
                </Card>
              </motion.div>
            </AnimatePresence>
          </button>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Sterowanie</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {index + 1} z {filtered.length}
              </p>
              <p className="rounded-md bg-muted p-3 text-sm">{card.lessonTitle || card.courseTitle}</p>
              <Button className="w-full" onClick={() => setFlipped((value) => !value)}>
                <RotateCcw className="size-4" />
                Odwróć
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={previous} disabled={index === 0}>
                  <ArrowLeft className="size-4" />
                </Button>
                <Button variant="outline" onClick={next} disabled={index >= filtered.length - 1}>
                  <ArrowRight className="size-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">Brak fiszek dla wybranego filtra.</CardContent>
        </Card>
      )}
    </div>
  );
}
