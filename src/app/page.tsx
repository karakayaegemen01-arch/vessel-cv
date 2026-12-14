"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loading } from "@/components/shared/Loading";
import { useSession } from "@/core/auth/session";
import { homePathFor } from "@/core/rbac/permissions";

// Faz 6'da burası giriş ekranına (telefon + şifre) yönlendirecek.
export default function RootPage() {
  const { ready, role } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (ready) router.replace(homePathFor(role));
  }, [ready, role, router]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Loading />
    </div>
  );
}
