"use client";

import { Check, Copy, KeyRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/core/i18n/I18nProvider";

/** Geçici şifreyi bir kez gösterir; personele iletilecek mesajı kopyalar. */
export function CredentialsCard({ name, phone, password }: { name: string; phone: string; password: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const message = t("users.shareMessage", { name, phone, password, url: typeof window !== "undefined" ? window.location.origin : "" });

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
        <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
          <KeyRound className="h-4 w-4" />
          {t("users.credsTitle")}
        </p>
        <dl className="mt-3 grid grid-cols-[auto,1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">{t("auth.phone")}</dt>
          <dd className="font-medium">{phone}</dd>
          <dt className="text-muted-foreground">{t("users.tempPassword")}</dt>
          <dd className="font-mono text-lg font-bold tracking-wider">{password}</dd>
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">{t("users.credsHint")}</p>
      </div>
      <Button
        variant="outline"
        className="w-full"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(message);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            /* pano izni yoksa sessizce geç */
          }
        }}
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
        {copied ? t("users.copied") : t("users.copyMessage")}
      </Button>
    </div>
  );
}
