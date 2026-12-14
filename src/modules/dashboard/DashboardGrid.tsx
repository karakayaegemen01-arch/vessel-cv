"use client";

import { ArrowDown, ArrowUp, GripVertical, LayoutGrid, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/core/i18n/I18nProvider";
import { cn } from "@/lib/utils";
import { storageGet, storageSet } from "@/lib/storage";

export type WidgetWidth = "third" | "half" | "twoThirds" | "full";
export type WidgetHeight = "auto" | "sm" | "md" | "lg";

export interface DashboardWidget {
  id: string;
  title: string;
  /** Varsayılan genişlik: tam satır (eski ayar) */
  wide?: boolean;
  /** Varsayılan genişlik (wide yerine) */
  width?: WidgetWidth;
  /** Varsayılan yükseklik */
  height?: WidgetHeight;
  node: ReactNode;
}

interface Size {
  w: WidgetWidth;
  h: WidgetHeight;
}

interface Layout {
  order: string[];
  size: Record<string, Size>;
  /** Eski sürümden kalan tam/yarım genişlik ayarı */
  wide?: Record<string, boolean>;
}

const WIDTHS: WidgetWidth[] = ["third", "half", "twoThirds", "full"];
const HEIGHTS: WidgetHeight[] = ["auto", "sm", "md", "lg"];

const WIDTH_CLASS: Record<WidgetWidth, string> = {
  third: "xl:col-span-4",
  half: "xl:col-span-6",
  twoThirds: "xl:col-span-8",
  full: "xl:col-span-12",
};

const HEIGHT_CLASS: Record<WidgetHeight, string> = {
  auto: "",
  sm: "h-[260px] overflow-auto",
  md: "h-[400px] overflow-auto",
  lg: "h-[560px] overflow-auto",
};

const WIDTH_LABEL: Record<WidgetWidth, string> = { third: "⅓", half: "½", twoThirds: "⅔", full: "1" };

/**
 * Dashboard kartlarını kullanıcının istediği sıraya ve boyuta göre dizer.
 * 12 sütunlu ızgara: her kart ⅓, ½, ⅔ veya tam genişlik olabilir; yükseklik otomatik, kısa, orta veya uzun seçilir.
 * Aynı satırdaki kartlar eşit yükseklikte durur. Düzen kullanıcıya özel saklanır.
 */
export function DashboardGrid({ storageKey, widgets }: { storageKey: string; widgets: DashboardWidget[] }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = storageGet(storageKey);
      const parsed = raw ? (JSON.parse(raw) as Partial<Layout>) : {};
      setLayout({ order: parsed.order ?? [], size: parsed.size ?? {}, wide: parsed.wide });
    } catch {
      setLayout({ order: [], size: {} });
    }
  }, [storageKey]);

  const save = (next: Layout) => {
    setLayout(next);
    storageSet(storageKey, JSON.stringify(next));
  };

  const ordered = useMemo(() => {
    const ids = widgets.map((w) => w.id);
    const saved = (layout?.order ?? []).filter((id) => ids.includes(id));
    const rest = ids.filter((id) => !saved.includes(id));
    return [...saved, ...rest].map((id) => widgets.find((w) => w.id === id)!);
  }, [widgets, layout]);

  const sizeOf = (w: DashboardWidget): Size => {
    const saved = layout?.size[w.id];
    if (saved) return saved;
    const legacy = layout?.wide?.[w.id];
    const width: WidgetWidth = legacy !== undefined ? (legacy ? "full" : "half") : (w.width ?? (w.wide ? "full" : "half"));
    return { w: width, h: w.height ?? "auto" };
  };

  function setSize(id: string, patch: Partial<Size>) {
    if (!layout) return;
    const w = widgets.find((x) => x.id === id)!;
    save({ order: ordered.map((x) => x.id), size: { ...layout.size, [id]: { ...sizeOf(w), ...patch } }, wide: layout.wide });
  }

  function move(id: string, to: number) {
    const ids = ordered.map((w) => w.id).filter((x) => x !== id);
    ids.splice(Math.max(0, Math.min(to, ids.length)), 0, id);
    save({ order: ids, size: layout?.size ?? {}, wide: layout?.wide });
  }

  if (!layout) return null;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
        {editing && (
          <>
            <span className="mr-auto text-xs text-muted-foreground">{t("dashLayout.hint")}</span>
            <Button variant="ghost" size="sm" onClick={() => save({ order: [], size: {} })}>
              <RotateCcw className="h-3.5 w-3.5" />
              {t("dashLayout.reset")}
            </Button>
          </>
        )}
        <Button variant={editing ? "default" : "outline"} size="sm" onClick={() => setEditing((v) => !v)}>
          <LayoutGrid className="h-3.5 w-3.5" />
          {editing ? t("dashLayout.done") : t("dashLayout.edit")}
        </Button>
      </div>

      <div className={cn("grid grid-flow-row-dense grid-cols-1 gap-4 xl:grid-cols-12", false)}>
        {ordered.map((w, i) => {
          const size = sizeOf(w);
          return (
            <div
              key={w.id}
              data-widget={w.id}
              className={cn(
                "relative flex min-w-0 flex-col",
                WIDTH_CLASS[size.w],
                editing && "rounded-xl ring-2 ring-primary/30",
                editing && overId === w.id && dragId !== w.id && "ring-primary",
                dragId === w.id && "opacity-50",
              )}
              draggable={editing}
              onDragStart={(e) => {
                setDragId(w.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                if (!editing || !dragId) return;
                e.preventDefault();
                setOverId(w.id);
              }}
              onDragLeave={() => setOverId((o) => (o === w.id ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                if (dragId && dragId !== w.id) move(dragId, i);
                setDragId(null);
                setOverId(null);
              }}
              onDragEnd={() => {
                setDragId(null);
                setOverId(null);
              }}
            >
              {editing && (
                <div className="flex flex-wrap items-center justify-between gap-1 rounded-t-xl bg-primary/5 p-1.5">
                  <span className="flex cursor-grab items-center gap-1 rounded-full border bg-card px-2 py-0.5 text-xs font-medium shadow-sm active:cursor-grabbing">
                    <GripVertical className="h-3.5 w-3.5 text-muted-foreground" />
                    {w.title}
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="hidden items-center rounded-full border bg-card p-0.5 shadow-sm xl:flex" title={t("dashLayout.width")}>
                      {WIDTHS.map((x) => (
                        <button
                          key={x}
                          type="button"
                          data-size={`w-${x}`}
                          onClick={() => setSize(w.id, { w: x })}
                          title={t(`dashLayout.widths.${x}`)}
                          className={cn(
                            "h-6 min-w-6 rounded-full px-1.5 text-xs font-semibold",
                            size.w === x ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                          )}
                        >
                          {WIDTH_LABEL[x]}
                        </button>
                      ))}
                    </span>
                    <span className="flex items-center rounded-full border bg-card p-0.5 shadow-sm" title={t("dashLayout.height")}>
                      {HEIGHTS.map((x) => (
                        <button
                          key={x}
                          type="button"
                          data-size={`h-${x}`}
                          onClick={() => setSize(w.id, { h: x })}
                          title={t(`dashLayout.heights.${x}`)}
                          className={cn(
                            "h-6 rounded-full px-1.5 text-xs font-semibold",
                            size.h === x ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                          )}
                        >
                          {t(`dashLayout.heightShort.${x}`)}
                        </button>
                      ))}
                    </span>
                    <span className="flex items-center gap-0.5 rounded-full border bg-card px-1 shadow-sm">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        disabled={i === 0}
                        onClick={() => move(w.id, i - 1)}
                        aria-label={t("dashLayout.up")}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        disabled={i === ordered.length - 1}
                        onClick={() => move(w.id, i + 1)}
                        aria-label={t("dashLayout.down")}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                    </span>
                  </span>
                </div>
              )}
              <div className={cn("flex-1 rounded-xl [&>*]:min-h-full", HEIGHT_CLASS[size.h], editing && "pointer-events-none select-none")}>{w.node}</div>
            </div>
          );
        })}
      </div>
    </>
  );
}
