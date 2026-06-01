"use client";

import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, BarChart3, Clock, Target } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { MetricCard } from "@/components/shared/metric-card";
import type { PlatformStats } from "@/types";

async function fetchStats(): Promise<PlatformStats> {
  const response = await fetch("/api/stats");
  if (!response.ok) throw new Error("Nie udało się pobrać statystyk.");
  return response.json();
}

export function StatsClient() {
  const { data, isLoading } = useQuery({ queryKey: ["stats"], queryFn: fetchStats });
  if (isLoading || !data) return <Skeleton className="h-[640px] w-full" />;

  const lastAccuracy = data.accuracy[data.accuracy.length - 1]?.value || 0;
  const minutes = data.studyTime.reduce((sum, item) => sum + item.minutes, 0);
  const completed = data.completedLessons.reduce((sum, item) => sum + item.completed, 0);
  const difficult = data.difficultSections.filter((item) => item.score < 80).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase text-primary">Analityka nauki</p>
        <h1 className="mt-1 text-3xl font-bold tracking-normal">Statystyki</h1>
        <p className="mt-2 text-sm text-muted-foreground">Skuteczność, czas nauki, ukończone lekcje i działy wymagające powtórki.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Ostatnia skuteczność" value={`${lastAccuracy}%`} description="Najnowszy egzamin próbny" icon={Target} tone="blue" />
        <MetricCard title="Czas nauki" value={`${minutes} min`} description="Czas zapisany w egzaminach" icon={Clock} tone="cyan" />
        <MetricCard title="Ukończone lekcje" value={completed} description="Wszystkie kursy" icon={Activity} tone="gold" />
        <MetricCard title="Trudne działy" value={difficult} description="Wynik poniżej 80%" icon={BarChart3} tone="red" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Skuteczność" description="Wyniki kolejnych egzaminów próbnych.">
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data.accuracy}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="label" />
              <YAxis domain={[0, 100]} />
              <Tooltip />
              <Line type="monotone" dataKey="value" stroke="#0b3d91" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Czas nauki" description="Czas trwania zapisanych podejść egzaminacyjnych.">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.studyTime}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="label" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="minutes" fill="#3abff8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Ukończone lekcje" description="Postęp lekcyjny według kursów.">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.completedLessons}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="label" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="completed" fill="#0b3d91" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Najtrudniejsze działy" description="Najniższe wyniki zapisane w postępach.">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.difficultSections}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="label" hide />
              <YAxis domain={[0, 100]} />
              <Tooltip />
              <Bar dataKey="score" fill="#ef4444" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}

function ChartCard({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
