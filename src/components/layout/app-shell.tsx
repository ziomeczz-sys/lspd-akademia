"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  Home,
  Layers3,
  LogOut,
  Menu,
  Moon,
  Shield,
  ShieldCheck,
  Sun,
  Users,
  X
} from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, initials } from "@/lib/utils";
import { useAppStore } from "@/store/app-store";
import type { RoleName, SessionUser } from "@/types";

const navItems = [
  { href: "/", label: "Dashboard", icon: Home },
  { href: "/courses", label: "Kursy", icon: BookOpen },
  { href: "/flashcards", label: "Fiszki", icon: Layers3 },
  { href: "/quizzes", label: "Quizy", icon: ClipboardCheck },
  { href: "/exam", label: "Egzamin", icon: GraduationCap },
  { href: "/stats", label: "Statystyki", icon: BarChart3 }
];

const adminItems = [
  { href: "/admin", label: "Administrator", icon: Users, roles: ["Owner", "Administrator"] as RoleName[] },
  { href: "/owner", label: "Owner", icon: ShieldCheck, roles: ["Owner"] as RoleName[] }
];

async function fetchSession(): Promise<{ user: SessionUser | null }> {
  const response = await fetch("/api/auth/session", { credentials: "same-origin" });
  if (response.status === 401) return { user: null };
  if (!response.ok) throw new Error("Nie udało się odczytać sesji.");
  return response.json();
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { sidebarOpen, setSidebarOpen, setUser } = useAppStore();
  const { data, isLoading, isError } = useQuery({ queryKey: ["session"], queryFn: fetchSession, retry: false });

  React.useEffect(() => {
    if (data?.user) setUser(data.user);
  }, [data?.user, setUser]);

  React.useEffect(() => {
    if (isLoading || isError) return;
    if (!data?.user) {
      const next = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
      router.replace(`/login${next}`);
    }
  }, [data?.user, isError, isLoading, pathname, router]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("Wylogowano.");
    router.replace("/login");
    router.refresh();
  }

  const user = data?.user;
  const availableAdminItems = adminItems.filter((item) => user && item.roles.includes(user.role));

  return (
    <div className="min-h-screen bg-background">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r bg-card transition-transform lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b px-4">
          <Link href="/" className="flex items-center gap-3" onClick={() => setSidebarOpen(false)}>
            <span className="grid size-10 place-items-center rounded-md bg-primary text-primary-foreground">
              <Shield className="size-5" />
            </span>
            <span>
              <span className="block text-sm font-bold">LSPD Akademia</span>
              <span className="block text-xs text-muted-foreground">BASIC / BASIC+</span>
            </span>
          </Link>
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Zamknij menu">
            <X />
          </Button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {[...navItems, ...availableAdminItems].map((item) => {
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t p-4">
          {isLoading || !user ? (
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-md" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-md bg-secondary text-sm font-bold">{initials(user.displayName)}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{user.displayName}</p>
                <p className="text-xs text-muted-foreground">{user.role}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={logout} aria-label="Wyloguj">
                <LogOut />
              </Button>
            </div>
          )}
        </div>
      </aside>

      {sidebarOpen ? <button className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Zamknij menu" /> : null}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-background/90 px-4 backdrop-blur lg:px-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Otwórz menu">
              <Menu />
            </Button>
            <Breadcrumbs pathname={pathname} />
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="Przełącz motyw"
          >
            <Sun className="size-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute size-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </Button>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 lg:px-6">{children}</main>
      </div>
    </div>
  );
}

function Breadcrumbs({ pathname }: { pathname: string }) {
  const labels: Record<string, string> = {
    courses: "Kursy",
    flashcards: "Fiszki",
    quizzes: "Quizy",
    exam: "Egzamin",
    stats: "Statystyki",
    admin: "Administrator",
    owner: "Owner",
    lessons: "Lekcje"
  };
  const parts = pathname.split("/").filter(Boolean);
  if (!parts.length) return <span className="text-sm font-semibold">Dashboard</span>;
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm">
      <Link href="/" className="text-muted-foreground hover:text-foreground">
        Dashboard
      </Link>
      {parts.map((part, index) => (
        <React.Fragment key={`${part}-${index}`}>
          <span className="text-muted-foreground">/</span>
          <span className={cn(index === parts.length - 1 ? "font-semibold" : "text-muted-foreground")}>{labels[part] || decodeURIComponent(part)}</span>
        </React.Fragment>
      ))}
    </div>
  );
}
