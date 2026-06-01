import { Suspense } from "react";
import { LoginForm } from "@/components/shared/login-form";
import { LoadingScreen } from "@/components/shared/loading-screen";

export default function LoginPage() {
  return (
    <Suspense fallback={<LoadingScreen label="Ładowanie logowania" />}>
      <LoginForm />
    </Suspense>
  );
}
