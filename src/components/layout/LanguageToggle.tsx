"use client";

import { useI18n } from "@/core/i18n/I18nProvider";
import { cn } from "@/lib/utils";

export function LanguageToggle() {
  const { locale, setLocale, t } = useI18n();
  return (
    <div className="flex rounded-md border p-0.5" role="group" aria-label={t("common.language")}>
      {(["tr", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLocale(l)}
          className={cn(
            "rounded px-2 py-1 text-xs font-semibold uppercase",
            l === locale ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
