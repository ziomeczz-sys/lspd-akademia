"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookPlus, KeyRound, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { secondsToTime } from "@/lib/utils";

type AdminUser = {
  id: string;
  login: string;
  displayName: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
};

type ResultRow = {
  id: string;
  user: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  createdAt: string;
};

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Operacja nie powiodła się.");
  return data;
}

export function AdminClient() {
  const queryClient = useQueryClient();
  const users = useQuery({ queryKey: ["admin-users"], queryFn: () => jsonFetch<AdminUser[]>("/api/admin/users") });
  const results = useQuery({ queryKey: ["admin-results"], queryFn: () => jsonFetch<ResultRow[]>("/api/admin/results") });
  const [newUser, setNewUser] = React.useState({ login: "", displayName: "", password: "", role: "Użytkownik" });
  const [course, setCourse] = React.useState({ title: "", slug: "", description: "", level: "" });
  const [lesson, setLesson] = React.useState({ courseId: "", title: "", summary: "", content: "" });
  const [flashcard, setFlashcard] = React.useState({ courseId: "", front: "", back: "", tags: "" });
  const [quiz, setQuiz] = React.useState({ courseId: "", lessonId: "", title: "", description: "" });

  const createUser = useMutation({
    mutationFn: () =>
      jsonFetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newUser)
      }),
    onSuccess: () => {
      toast.success("Konto utworzone.");
      setNewUser({ login: "", displayName: "", password: "", role: "Użytkownik" });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Błąd tworzenia konta.")
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => jsonFetch(`/api/admin/users/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Konto dezaktywowane.");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    }
  });

  const resetPassword = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      jsonFetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      }),
    onSuccess: () => toast.success("Hasło zresetowane.")
  });

  const createLesson = useMutation({
    mutationFn: () =>
      jsonFetch("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "lesson", ...lesson })
      }),
    onSuccess: () => {
      toast.success("Lekcja dodana.");
      setLesson({ courseId: "", title: "", summary: "", content: "" });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Błąd dodawania lekcji.")
  });

  const createCourse = useMutation({
    mutationFn: () =>
      jsonFetch("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "course", ...course })
      }),
    onSuccess: () => {
      toast.success("Kurs dodany.");
      setCourse({ title: "", slug: "", description: "", level: "" });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Błąd dodawania kursu.")
  });

  const createFlashcard = useMutation({
    mutationFn: () =>
      jsonFetch("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "flashcard", courseId: flashcard.courseId, front: flashcard.front, back: flashcard.back, tags: flashcard.tags.split(",").map((tag) => tag.trim()).filter(Boolean) })
      }),
    onSuccess: () => {
      toast.success("Fiszka dodana.");
      setFlashcard({ courseId: "", front: "", back: "", tags: "" });
    }
  });

  const createQuiz = useMutation({
    mutationFn: () =>
      jsonFetch("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "quiz", courseId: quiz.courseId, lessonId: quiz.lessonId || null, title: quiz.title, description: quiz.description })
      }),
    onSuccess: () => {
      toast.success("Quiz dodany.");
      setQuiz({ courseId: "", lessonId: "", title: "", description: "" });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Błąd dodawania quizu.")
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase text-primary">Panel administracyjny</p>
        <h1 className="mt-1 text-3xl font-bold tracking-normal">Zarządzanie platformą</h1>
        <p className="mt-2 text-sm text-muted-foreground">Tworzenie kont, reset haseł, dezaktywacja użytkowników, treści kursów i przegląd wyników.</p>
      </div>

      <Tabs defaultValue="users">
        <TabsList className="mb-4">
          <TabsTrigger value="users">Konta</TabsTrigger>
          <TabsTrigger value="content">Treści</TabsTrigger>
          <TabsTrigger value="results">Wyniki</TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Utwórz konto</CardTitle>
              <CardDescription>Rejestracja jest wyłączona, więc konta powstają wyłącznie tutaj.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-5">
              <Field label="Login">
                <Input value={newUser.login} onChange={(event) => setNewUser({ ...newUser, login: event.target.value })} />
              </Field>
              <Field label="Nazwa">
                <Input value={newUser.displayName} onChange={(event) => setNewUser({ ...newUser, displayName: event.target.value })} />
              </Field>
              <Field label="Hasło">
                <Input type="password" value={newUser.password} onChange={(event) => setNewUser({ ...newUser, password: event.target.value })} />
              </Field>
              <Field label="Rola">
                <Select value={newUser.role} onChange={(event) => setNewUser({ ...newUser, role: event.target.value })}>
                  <option>Użytkownik</option>
                  <option>Instruktor</option>
                  <option>Administrator</option>
                </Select>
              </Field>
              <Button className="self-end" onClick={() => createUser.mutate()} disabled={createUser.isPending}>
                <UserPlus className="size-4" />
                Dodaj
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Użytkownicy</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Użytkownik</TableHead>
                    <TableHead>Rola</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Ostatnie logowanie</TableHead>
                    <TableHead className="text-right">Akcje</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(users.data || []).map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <p className="font-semibold">{user.displayName}</p>
                        <p className="text-xs text-muted-foreground">{user.login}</p>
                      </TableCell>
                      <TableCell>{user.role}</TableCell>
                      <TableCell>
                        <Badge variant={user.isActive ? "default" : "secondary"}>{user.isActive ? "aktywne" : "wyłączone"}</Badge>
                      </TableCell>
                      <TableCell>{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString("pl-PL") : "brak"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const password = window.prompt("Nowe hasło użytkownika:");
                              if (password) resetPassword.mutate({ id: user.id, password });
                            }}
                          >
                            <KeyRound className="size-4" />
                          </Button>
                          <Button variant="destructive" size="sm" onClick={() => deactivate.mutate(user.id)}>
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="content" className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Dodaj kurs</CardTitle>
              <CardDescription>Nowy kurs pojawi się w katalogu po zapisaniu.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Field label="Tytuł">
                <Input value={course.title} onChange={(event) => setCourse({ ...course, title: event.target.value })} />
              </Field>
              <Field label="Slug">
                <Input value={course.slug} onChange={(event) => setCourse({ ...course, slug: event.target.value })} />
              </Field>
              <Field label="Poziom">
                <Input value={course.level} onChange={(event) => setCourse({ ...course, level: event.target.value })} />
              </Field>
              <Field label="Opis">
                <Textarea value={course.description} onChange={(event) => setCourse({ ...course, description: event.target.value })} />
              </Field>
              <Button onClick={() => createCourse.mutate()} disabled={createCourse.isPending}>
                <BookPlus className="size-4" />
                Zapisz kurs
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Dodaj lekcję</CardTitle>
              <CardDescription>Podaj identyfikator kursu z Supabase oraz treść działu.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Field label="Course ID">
                <Input value={lesson.courseId} onChange={(event) => setLesson({ ...lesson, courseId: event.target.value })} />
              </Field>
              <Field label="Tytuł">
                <Input value={lesson.title} onChange={(event) => setLesson({ ...lesson, title: event.target.value })} />
              </Field>
              <Field label="Podsumowanie">
                <Input value={lesson.summary} onChange={(event) => setLesson({ ...lesson, summary: event.target.value })} />
              </Field>
              <Field label="Treść">
                <Textarea value={lesson.content} onChange={(event) => setLesson({ ...lesson, content: event.target.value })} />
              </Field>
              <Button onClick={() => createLesson.mutate()} disabled={createLesson.isPending}>
                <BookPlus className="size-4" />
                Zapisz lekcję
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Dodaj fiszkę</CardTitle>
              <CardDescription>Fiszka może być przypisana do kursu i tagów tematycznych.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Field label="Course ID">
                <Input value={flashcard.courseId} onChange={(event) => setFlashcard({ ...flashcard, courseId: event.target.value })} />
              </Field>
              <Field label="Pytanie">
                <Input value={flashcard.front} onChange={(event) => setFlashcard({ ...flashcard, front: event.target.value })} />
              </Field>
              <Field label="Odpowiedź">
                <Textarea value={flashcard.back} onChange={(event) => setFlashcard({ ...flashcard, back: event.target.value })} />
              </Field>
              <Field label="Tagi po przecinku">
                <Input value={flashcard.tags} onChange={(event) => setFlashcard({ ...flashcard, tags: event.target.value })} />
              </Field>
              <Button onClick={() => createFlashcard.mutate()} disabled={createFlashcard.isPending}>
                <BookPlus className="size-4" />
                Zapisz fiszkę
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Dodaj quiz</CardTitle>
              <CardDescription>Quiz można podpiąć do kursu lub konkretnej lekcji.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Field label="Course ID">
                <Input value={quiz.courseId} onChange={(event) => setQuiz({ ...quiz, courseId: event.target.value })} />
              </Field>
              <Field label="Lesson ID opcjonalnie">
                <Input value={quiz.lessonId} onChange={(event) => setQuiz({ ...quiz, lessonId: event.target.value })} />
              </Field>
              <Field label="Tytuł">
                <Input value={quiz.title} onChange={(event) => setQuiz({ ...quiz, title: event.target.value })} />
              </Field>
              <Field label="Opis">
                <Textarea value={quiz.description} onChange={(event) => setQuiz({ ...quiz, description: event.target.value })} />
              </Field>
              <Button onClick={() => createQuiz.mutate()} disabled={createQuiz.isPending}>
                <BookPlus className="size-4" />
                Zapisz quiz
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="results">
          <Card>
            <CardHeader>
              <CardTitle>Wyniki egzaminów</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Użytkownik</TableHead>
                    <TableHead>Wynik</TableHead>
                    <TableHead>Poprawne</TableHead>
                    <TableHead>Czas</TableHead>
                    <TableHead>Data</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(results.data || []).map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.user}</TableCell>
                      <TableCell>{row.score}%</TableCell>
                      <TableCell>
                        {row.correctCount}/{row.totalQuestions}
                      </TableCell>
                      <TableCell>{secondsToTime(row.durationSeconds)}</TableCell>
                      <TableCell>{new Date(row.createdAt).toLocaleString("pl-PL")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
