import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type MetricCardProps = {
  title: string;
  value: string | number;
  description: string;
  icon: LucideIcon;
  tone?: "blue" | "cyan" | "gold" | "red";
};

const toneClass = {
  blue: "bg-primary/10 text-primary",
  cyan: "bg-accent/15 text-accent-foreground dark:text-accent",
  gold: "bg-police-gold/20 text-police-navy dark:text-police-gold",
  red: "bg-police-red/12 text-police-red"
};

export function MetricCard({ title, value, description, icon: Icon, tone = "blue" }: MetricCardProps) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="flex items-center gap-4 p-5">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-md", toneClass[tone])}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-1 text-2xl font-bold tracking-normal">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        </div>
      </CardContent>
    </Card>
  );
}
