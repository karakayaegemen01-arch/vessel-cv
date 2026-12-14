"use client";

import { KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Loading } from "@/components/shared/Loading";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import { homePathFor } from "@/core/rbac/permissions";
import { AuthCard } from "@/modules/auth/AuthCard";

export default function ChangePasswordPage() {
  const { t } = useI18n();
  const { ready, user, changePassword } = useSession();
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");

  if (!ready || !user) return <Loading />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (next.length < 8 || !/\d/.test(next) || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(next)) return setError(t("auth.errors.weak"));
    if (next !== repeat) return setError(t("auth.errors.mismatch"));
    if (next === current) return setError(t("auth.errors.same"));
    const ok = await changePassword(current, next);
    if (!ok) return setError(t("auth.errors.wrong_current"));
    router.replace(homePathFor(user!.role));
  }

  return (
    <AuthCard
      title={user.mustChangePassword ? t("auth.firstLoginTitle") : t("auth.changeTitle")}
      subtitle={user.mustChangePassword ? t("auth.firstLoginSubtitle", { name: user.fullName }) : undefined}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label={user.mustChangePassword ? t("auth.tempPassword") : t("auth.currentPassword")}>
          <Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        </Field>
        <Field label={t("auth.newPassword")} hint={t("auth.passwordRule")}>
          <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
        </Field>
        <Field label={t("auth.repeatPassword")} error={error}>
          <Input type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} required />
        </Field>
        <Button type="submit" className="w-full">
          <KeyRound className="h-4 w-4" />
          {t("auth.saveNewPassword")}
        </Button>
      </form>
    </AuthCard>
  );
}
