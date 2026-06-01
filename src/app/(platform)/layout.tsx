import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

export default async function PlatformLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) {
    redirect("/login");
  }

  return <AppShell>{children}</AppShell>;
}
