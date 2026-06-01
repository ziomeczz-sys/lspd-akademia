"use client";

import { useQuery } from "@tanstack/react-query";
import { Activity, BookOpen, ClipboardCheck, ShieldCheck, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { MetricCard } from "@/components/shared/metric-card";

type OwnerOverview = {
  totals: {
    users: number;
    activeUsers: number;
    courses: number;
    lessons: number;
    attempts: number;
    averageScore: number;
  };
  roleDistribution: Array<{ role: string; count: number }>;
  logs: Array<{
    id: string;
    actor: string;
    action: string;
    entityType: string;
    metadata: Record<string, unknown>;
    createdAt: string;
  }>;
};

async function fetchOverview(): Promise<OwnerOverview> {
  const response = await fetch("/api/owner/overview");
  if (!response.ok) throw new Error("Nie udało się pobrać panelu Owner.");
  return response.json();
}

export function OwnerClient() {
  const { data, isLoading } = useQuery({ queryKey: ["owner-overview"], queryFn: fetchOverview });
  if (isLoading || !data) return <Skeleton className="h-[640px] w-full" />;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase text-primary">Panel Owner</p>
        <h1 className="mt-1 text-3xl font-bold tracking-normal">Kontrola platformy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Pełny dostęp do administratorów, logów systemowych i statystyk Akademii LSPD.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Użytkownicy" value={data.totals.users} description={`${data.totals.activeUsers} aktywnych`} icon={Users} tone="blue" />
        <MetricCard title="Kursy" value={data.totals.courses} description={`${data.totals.lessons} lekcji`} icon={BookOpen} tone="cyan" />
        <MetricCard title="Egzaminy" value={data.totals.attempts} description="Zapisane podejścia" icon={ClipboardCheck} tone="gold" />
        <MetricCard title="Średni wynik" value={`${data.totals.averageScore}%`} description="Cała platforma" icon={ShieldCheck} tone="red" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Role</CardTitle>
            <CardDescription>Rozkład kont według uprawnień.</CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.roleDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="role" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#0b3d91" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="size-5 text-primary" />
              Logi systemowe
            </CardTitle>
            <CardDescription>Ostatnie akcje użytkowników i administracji.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Aktor</TableHead>
                  <TableHead>Akcja</TableHead>
                  <TableHead>Obiekt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell>{new Date(log.createdAt).toLocaleString("pl-PL")}</TableCell>
                    <TableCell>{log.actor}</TableCell>
                    <TableCell>{log.action}</TableCell>
                    <TableCell>{log.entityType}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
