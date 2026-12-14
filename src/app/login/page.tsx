"use client";

import { LogIn, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { DEMO_ROLES, useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import { homePathFor } from "@/core/rbac/permissions";
import { AuthCard } from "@/modules/auth/AuthCard";

export default function LoginPage() {
  const { t } = useI18n();
  const { login, setRole } = useSession();
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await login(phone, password);
    setBusy(false);
    if (!res.ok) {
      setError(t(`auth.errors.${res.error}`));
      return;
    }
    router.replace(res.user.mustChangePassword ? "/change-password" : homePathFor(res.user.role));
  }

  return (
    <AuthCard title={t("auth.loginTitle")} subtitle={t("auth.loginSubtitle")}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("auth.phone")}>
          <Input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+90 5xx xxx xx xx"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
        </Field>
        <Field label={t("auth.password")} error={error}>
          <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <Button type="submit" className="w-full" disabled={busy}>
          <LogIn className="h-4 w-4" />
          {t("auth.loginButton")}
        </Button>
        <p className="text-center text-xs text-muted-foreground">{t("auth.noSignup")}</p>
      </form>

      <div className="mt-6 border-t pt-4">
        <p className="mb-2 text-xs font-medium text-amber-700 dark:text-amber-300">{t("auth.demoTitle")}</p>
        <div className="grid grid-cols-2 gap-2">
          {DEMO_ROLES.map((r) => (
            <Button
              key={r}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setRole(r);
                router.replace(homePathFor(r));
              }}
            >
              <UserRound className="h-3.5 w-3.5" />
              {t(`roles.${r}`)}
            </Button>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{t("auth.demoHint")}</p>
      </div>
    </AuthCard>
  );
}
