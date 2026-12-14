"use client";

import { storageGet } from "@/lib/storage";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loading } from "@/components/shared/Loading";
import { useSession } from "@/core/auth/session";
import { homePathFor } from "@/core/rbac/permissions";

// Oturum açılmışsa kullanıcının ana sayfasına, açılmamışsa giriş ekranına yönlendirir.
export default function RootPage() {
  const { ready, role } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!storageGet("vessel-cv:session-user")) router.replace("/login");
    else if (ready) router.replace(homePathFor(role));
  }, [ready, role, router]);

  // Güvenlik ağı: oturum birkaç saniyede hazırlanamazsa giriş ekranına geç
  useEffect(() => {
    const id = setTimeout(() => {
      if (window.location.pathname === "/") window.location.replace("/login");
    }, 4000);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Loading />
    </div>
  );
}
