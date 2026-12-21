"use client";

import { Download, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/core/i18n/I18nProvider";
import { usePwa } from "./PwaProvider";

/** Telefona "uygulama" olarak ekleme: Android/Chrome'da tek düğme, iPhone'da Paylaş > Ana Ekrana Ekle */
export function InstallCard() {
  const { t } = useI18n();
  const { canInstall, install } = usePwa();
  const standalone = typeof window !== "undefined" && window.matchMedia?.("(display-mode: standalone)").matches;
  if (standalone) return null;
  const ios = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
  return (
    <Card>
      <CardContent className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-ink text-primary">
          <Smartphone className="h-5 w-5" />
        </span>
        <div className="flex-1 space-y-2">
          <p className="font-display font-bold">{t("pwa.installTitle")}</p>
          <p className="text-sm text-muted-foreground">{t(ios ? "pwa.installIos" : canInstall ? "pwa.installBody" : "pwa.installManual")}</p>
          {canInstall && (
            <Button size="sm" onClick={install}>
              <Download className="h-4 w-4" />
              {t("pwa.install")}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
