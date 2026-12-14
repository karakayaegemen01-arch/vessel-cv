"use client";

import type { ReactNode } from "react";
import { SessionProvider } from "@/core/auth/session";
import { I18nProvider } from "@/core/i18n/I18nProvider";
import { ThemeProvider } from "@/core/theme/ThemeProvider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <I18nProvider>
        <SessionProvider>{children}</SessionProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
