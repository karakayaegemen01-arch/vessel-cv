"use client";

import type { ReactNode } from "react";
import { SessionProvider } from "@/core/auth/session";
import { I18nProvider } from "@/core/i18n/I18nProvider";
import { ThemeProvider } from "@/core/theme/ThemeProvider";
import { PwaProvider } from "@/components/pwa/PwaProvider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <I18nProvider>
        <SessionProvider>
          <PwaProvider>{children}</PwaProvider>
        </SessionProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
