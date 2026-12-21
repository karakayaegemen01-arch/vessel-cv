import { cn } from "@/lib/utils";

/** vesselcv.com logosu. Açık temada antrasit, koyu temada açık gri yazılı sürüm gösterilir. */
export function Logo({ className, onDark }: { className?: string; /** Her zaman koyu zemin üzerinde (ör. kenar menü) */ onDark?: boolean }) {
  return (
    <span className={cn("inline-block shrink-0", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.png" alt="vesselcv.com" className={cn("h-full w-auto max-w-none", onDark ? "hidden" : "dark:hidden")} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo-dark.png" alt="vesselcv.com" className={cn("h-full w-auto max-w-none", onDark ? "block" : "hidden dark:block")} />
    </span>
  );
}
