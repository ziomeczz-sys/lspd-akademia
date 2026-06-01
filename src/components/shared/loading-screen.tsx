import { ShieldCheck } from "lucide-react";

export function LoadingScreen({ label = "Ładowanie" }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex items-center gap-3 rounded-lg border bg-card px-5 py-4 shadow-sm">
        <span className="grid size-10 place-items-center rounded-md bg-primary text-primary-foreground">
          <ShieldCheck className="size-5 animate-pulse" />
        </span>
        <div>
          <p className="text-sm font-semibold">{label}</p>
          <p className="text-xs text-muted-foreground">Synchronizacja danych szkoleniowych LSPD</p>
        </div>
      </div>
    </div>
  );
}
