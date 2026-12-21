"use client";

import { useRouter } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { DEMO_ROLES, useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import { homePathFor } from "@/core/rbac/permissions";
import type { Role } from "@/domain/types";
import { cn } from "@/lib/utils";

/** Hızlı test için rol değiştirici. Faz 6'da yalnızca demo ortamında gösterilecek. */
export function DemoRoleSwitcher() {
  const { role, setRole, user } = useSession();
  const { t } = useI18n();
  const router = useRouter();

  function change(next: Role) {
    if (next === role) return;
    setRole(next);
    router.push(homePathFor(next));
  }

  return (
    <div className="flex items-center gap-2">
      <span className="hidden items-center gap-1 text-xs font-medium text-muted-foreground lg:inline-flex">
        <FlaskConical className="h-3.5 w-3.5" />
        {t("demo.label")}
      </span>

      {/* Masaüstü: segmentli düğmeler */}
      <div className="hidden rounded-sm border border-dashed border-foreground/30 p-0.5 sm:flex">
        {DEMO_ROLES.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => change(r)}
            className={cn(
              "rounded px-2.5 py-1 text-xs font-medium transition-colors",
              r === role
                ? "bg-ink text-ink-foreground dark:bg-foreground dark:text-background"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {t(`roles.${r}`)}
          </button>
        ))}
      </div>

      {/* Mobil: açılır liste */}
      <select
        aria-label={t("demo.label")}
        value={role}
        onChange={(e) => change(e.target.value as Role)}
        className="h-8 rounded-sm border border-dashed border-foreground/30 bg-card px-2 text-xs font-medium sm:hidden"
      >
        {DEMO_ROLES.map((r) => (
          <option key={r} value={r}>
            {t(`roles.${r}`)}
          </option>
        ))}
      </select>

      {user && (
        <span className="hidden text-xs text-muted-foreground xl:inline" title={t("demo.actingAs")}>
          {user.fullName}
        </span>
      )}
    </div>
  );
}
