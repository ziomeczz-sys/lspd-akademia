"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { AlarmClock, CheckCircle2, GraduationCap, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { useAppStore } from "@/store/app-store";
import { secondsToTime } from "@/lib/utils";
import type { AttemptResult, ExamQuestion } from "@/types";

export function ExamClient() {
  const { examCount, setExamCount } = useAppStore();
  const [questions, setQuestions] = React.useState<ExamQuestion[]>([]);
  const [answers, setAnswers] = React.useState<Record<string, string[]>>({});
  const [startedAt, setStartedAt] = React.useState<number | null>(null);
  const [elapsed, setElapsed] = React.useState(0);
  const [result, setResult] = React.useState<AttemptResult | null>(null);

  React.useEffect(() => {
    if (!startedAt || result) return;
    const interval = window.setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => window.clearInterval(interval);
  }, [result, startedAt]);

  const start = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/exam/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ count: examCount })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Nie udało się rozpocząć egzaminu.");
      return data.questions as ExamQuestion[];
    },
    onSuccess: (data) => {
      setQuestions(data);
      setAnswers({});
      setResult(null);
      setStartedAt(Date.now());
      setElapsed(0);
      toast.success(`Egzamin uruchomiony: ${data.length} pytań.`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Błąd egzaminu.")
  });

  const submit = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/exam/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          durationSeconds: elapsed || 1,
          questionIds: questions.map((question) => question.id),
          answers
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Nie udało się zakończyć egzaminu.");
      return data as AttemptResult;
    },
    onSuccess: (data) => {
      setResult(data);
      toast.success(`Egzamin zakończony: ${data.score}%`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Błąd egzaminu.")
  });

  function choose(question: ExamQuestion, answerId: string) {
    if (result) return;
    setAnswers((current) => {
      const selected = current[question.id] || [];
      if (question.type !== "multiple") return { ...current, [question.id]: [answerId] };
      return { ...current, [question.id]: selected.includes(answerId) ? selected.filter((id) => id !== answerId) : [...selected, answerId] };
    });
  }

  const answered = Object.values(answers).filter((value) => value.length).length;
  const progress = questions.length ? (answered / questions.length) * 100 : 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="rounded-lg border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase text-primary">Egzamin próbny</p>
            <h1 className="mt-1 text-3xl font-bold tracking-normal">Losowy test z całej bazy</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Timer startuje po wylosowaniu pytań. Wynik zapisuje się w statystykach i panelu administratora.</p>
          </div>
          <div className="flex gap-2">
            <Select value={String(examCount)} onChange={(event) => setExamCount(Number(event.target.value) as 25 | 50 | 100)} disabled={questions.length > 0 && !result}>
              <option value="25">25 pytań</option>
              <option value="50">50 pytań</option>
              <option value="100">100 pytań</option>
            </Select>
            <Button onClick={() => start.mutate()} disabled={start.isPending || (questions.length > 0 && !result)}>
              <GraduationCap className="size-4" />
              Start
            </Button>
          </div>
        </div>
      </section>

      {questions.length ? (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <CardTitle>Arkusz egzaminacyjny</CardTitle>
                <CardDescription>
                  Odpowiedziano: {answered}/{questions.length}
                </CardDescription>
              </div>
              <Badge variant="outline" className="w-fit">
                <AlarmClock className="mr-1 size-3" />
                {secondsToTime(elapsed)}
              </Badge>
            </div>
            <Progress value={progress} />
          </CardHeader>
          <CardContent className="space-y-4">
            {questions.map((question, index) => (
              <div key={question.id} className="rounded-lg border p-4">
                <div className="mb-3 flex items-center gap-2">
                  <Badge variant="secondary">{index + 1}</Badge>
                  <span className="text-xs text-muted-foreground">{question.type === "multiple" ? "Wielokrotny wybór" : question.type === "true_false" ? "Prawda/Fałsz" : "ABCD"}</span>
                </div>
                <p className="font-semibold leading-6">{question.prompt}</p>
                <div className="mt-4 grid gap-2">
                  {question.answers.map((answer) => {
                    const selected = (answers[question.id] || []).includes(answer.id);
                    return (
                      <button
                        key={answer.id}
                        type="button"
                        onClick={() => choose(question, answer.id)}
                        className={`rounded-md border p-3 text-left text-sm transition-colors ${selected ? "border-primary bg-primary/10" : "hover:bg-muted"}`}
                      >
                        {answer.body}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <Button className="w-full" size="lg" onClick={() => submit.mutate()} disabled={submit.isPending || Boolean(result)}>
              Zakończ egzamin
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {result ? (
        <Card>
          <CardHeader>
            <CardTitle>Wynik: {result.score}%</CardTitle>
            <CardDescription>
              {result.correctCount}/{result.totalQuestions} poprawnie, czas: {secondsToTime(result.durationSeconds)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Progress value={result.score} />
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-md border p-4">
                <h3 className="flex items-center gap-2 font-semibold">
                  <XCircle className="size-4 text-red-600" />
                  Błędne odpowiedzi
                </h3>
                <div className="mt-3 space-y-3">
                  {result.wrongAnswers.length ? (
                    result.wrongAnswers.map((item, index) => (
                      <div key={index} className="rounded-md bg-muted p-3 text-sm">
                        <p className="font-semibold">{item.question}</p>
                        <p className="mt-1 text-red-600">{item.selected.join(", ") || "brak odpowiedzi"}</p>
                        <p className="mt-1 text-green-700 dark:text-green-400">{item.correct.join(", ")}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">Brak błędnych odpowiedzi.</p>
                  )}
                </div>
              </div>
              <div className="rounded-md border p-4">
                <h3 className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="size-4 text-green-600" />
                  Rekomendacje
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  {result.recommendations.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
