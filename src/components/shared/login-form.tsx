"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Lock, Shield, Siren } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [login, setLogin] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ login, password })
    });
    const data = await response.json().catch(() => ({}));
    setLoading(false);
    if (!response.ok) {
      toast.error(data.error || "Nie udało się zalogować.");
      return;
    }
    toast.success("Zalogowano do Akademii LSPD.");
    router.replace(searchParams.get("next") || "/");
    router.refresh();
  }

  return (
    <main className="police-grid grid min-h-screen place-items-center bg-police-navy p-4 text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(58,191,248,0.22),transparent_34%),linear-gradient(135deg,rgba(7,20,38,0.92),rgba(11,61,145,0.74))]" />
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="mb-6 flex items-center gap-3">
          <div className="grid size-12 place-items-center rounded-lg bg-white text-police-blue">
            <Shield className="size-7" />
          </div>
          <div>
            <p className="text-sm uppercase text-cyan-100">Los Santos Police Department</p>
            <h1 className="text-2xl font-bold tracking-normal">Akademia LSPD</h1>
          </div>
        </div>
        <Card className="border-white/15 bg-white/95 text-foreground shadow-2xl dark:bg-card/95">
          <CardContent className="p-6">
            <div className="mb-6 flex items-start gap-3 rounded-md bg-primary/10 p-3 text-primary">
              <Siren className="mt-0.5 size-5" />
              <div>
                <p className="text-sm font-semibold">Dostęp tylko dla utworzonych kont</p>
                <p className="text-xs text-muted-foreground">Pierwsze uruchomienie automatycznie zakłada konto Owner.</p>
              </div>
            </div>
            <form className="space-y-4" onSubmit={onSubmit}>
              <div className="space-y-2">
                <Label htmlFor="login">Login</Label>
                <Input id="login" value={login} onChange={(event) => setLogin(event.target.value)} autoComplete="username" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Hasło</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                />
              </div>
              <Button className="w-full" size="lg" disabled={loading}>
                <Lock className="size-4" />
                {loading ? "Sprawdzanie dostępu..." : "Zaloguj"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </main>
  );
}
