"use client";

import * as React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, ClipboardCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import type { AttemptResult, Quiz } from "@/types";

async function fetchQuizzes(): Promise<Quiz[]> {
  const response = await fetch("/api/quizzes");
  if (!response.ok) throw new Error("Nie udało się pobrać quizów.");
  return response.json();
}

export function QuizzesClient() {
  const { data, isLoading } = useQuery({ queryKey: ["quizzes"], queryFn: fetchQuizzes });
  const [quizId, setQuizId] = React.useState<string>("");
  const [answers, setAnswers] = React.useState<Record<string, string[]>>({});
  const [result, setResult] = React.useState<AttemptResult | null>(null);
  const quizzes = React.useMemo(() => data || [], [data]);
  const active = quizzes.find((quiz) => quiz.id === quizId) || quizzes[0];

  React.useEffect(() => {
    if (!quizId && quizzes[0]) setQuizId(quizzes[0].id);
  }, [quizId, quizzes]);

  const submit = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/quizzes/${active.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Nie udało się sprawdzić quizu.");
      return data as AttemptResult;
    },
    onSuccess: (data) => {
      setResult(data);
      toast.success(`Quiz zakończony: ${data.score}%`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Błąd quizu.")
  });

  if (isLoading || !active) return <Skeleton className="h-[640px] w-full" />;

  function toggle(questionId: string, answerId: string, multiple: boolean) {
    setResult(null);
    setAnswers((current) => {
      const selected = current[questionId] || [];
      if (!multiple) return { ...current, [questionId]: [answerId] };
      return {
        ...current,
        [questionId]: selected.includes(answerId) ? selected.filter((id) => id !== answerId) : [...selected, answerId]
      };
    });
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase text-primary">Testy wiedzy</p>
          <h1 className="mt-1 text-3xl font-bold tracking-normal">Quizy szkoleniowe</h1>
          <p className="mt-2 text-sm text-muted-foreground">ABCD, prawda/fałsz i pytania wielokrotnego wyboru z wyjaśnieniami po zakończeniu.</p>
        </div>
        <Select
          className="w-full md:w-96"
          value={active.id}
          onChange={(event) => {
            setQuizId(event.target.value);
            setAnswers({});
            setResult(null);
          }}
        >
          {quizzes.map((quiz) => (
            <option key={quiz.id} value={quiz.id}>
              {quiz.title}
            </option>
          ))}
        </Select>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>{active.title}</CardTitle>
              <CardDescription className="mt-2">{active.description}</CardDescription>
            </div>
            <Badge variant="accent">{active.courseTitle}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {active.questions.map((question, questionIndex) => (
            <div key={question.id} className="rounded-lg border p-4">
              <div className="mb-3 flex items-center gap-2">
                <Badge variant="outline">{question.type === "multiple" ? "Wielokrotny wybór" : question.type === "true_false" ? "Prawda/Fałsz" : "ABCD"}</Badge>
                <span className="text-xs text-muted-foreground">Pytanie {questionIndex + 1}</span>
              </div>
              <p className="font-semibold leading-6">{question.prompt}</p>
              <div className="mt-4 grid gap-2">
                {question.answers.map((answer) => {
                  const selected = (answers[question.id] || []).includes(answer.id);
                  const answerResult = result?.answerResults?.[question.id];
                  const showCorrect = Boolean(answerResult?.correctIds.includes(answer.id));
                  const showWrong = Boolean(answerResult && selected && !answerResult.correctIds.includes(answer.id));
                  return (
                    <button
                      key={answer.id}
                      type="button"
                      onClick={() => toggle(question.id, answer.id, question.type === "multiple")}
                      className={`flex items-center justify-between rounded-md border p-3 text-left text-sm transition-colors ${
                        showCorrect ? "border-green-500 bg-green-500/10" : showWrong ? "border-red-500 bg-red-500/10" : selected ? "border-primary bg-primary/10" : "hover:bg-muted"
                      }`}
                    >
                      {answer.body}
                      {showCorrect ? <CheckCircle2 className="size-4 text-green-600" /> : showWrong ? <XCircle className="size-4 text-red-600" /> : null}
                    </button>
                  );
                })}
              </div>
              {result ? <p className="mt-3 rounded-md bg-muted p-3 text-sm text-muted-foreground">{question.explanation}</p> : null}
            </div>
          ))}

          <Button onClick={() => submit.mutate()} disabled={submit.isPending} className="w-full">
            <ClipboardCheck className="size-4" />
            Zakończ quiz
          </Button>
        </CardContent>
      </Card>

      {result ? (
        <Card>
          <CardHeader>
            <CardTitle>Wynik: {result.score}%</CardTitle>
            <CardDescription>
              Poprawne odpowiedzi: {result.correctCount}/{result.totalQuestions}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Progress value={result.score} />
            {result.wrongAnswers.length ? (
              <div className="space-y-3">
                {result.wrongAnswers.map((item, index) => (
                  <div key={index} className="rounded-md border p-3 text-sm">
                    <p className="font-semibold">{item.question}</p>
                    <p className="mt-2 text-red-600">Błędnie: {item.selected.join(", ") || "brak odpowiedzi"}</p>
                    <p className="mt-1 text-green-700 dark:text-green-400">Poprawnie: {item.correct.join(", ")}</p>
                    <p className="mt-2 text-muted-foreground">{item.explanation}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-md bg-green-500/10 p-3 text-sm text-green-700 dark:text-green-300">Wszystkie odpowiedzi są poprawne.</p>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
