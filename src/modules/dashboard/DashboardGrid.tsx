"use client";

import { ArrowDown, ArrowUp, Columns2, GripVertical, LayoutGrid, RotateCcw, Square } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/core/i18n/I18nProvider";
import { cn } from "@/lib/utils";
import { storageGet, storageSet } from "@/lib/storage";

export interface DashboardWidget {
  id: string;
  title: string;
  /** Varsayılan genişlik: iki sütunu kaplar */
  wide?: boolean;
  node: ReactNode;
}

interface Layout {
  order: string[];
  wide: Record<string, boolean>;
}

/**
 * Dashboard kartlarını kullanıcının istediği sıraya ve genişliğe göre dizer.
 * "Düzenle" modunda kartlar sürükle-bırak veya ok butonlarıyla taşınır; düzen kullanıcıya özel saklanır.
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
      setLayout(raw ? (JSON.parse(raw) as Layout) : { order: [], wide: {} });
    } catch {
      setLayout({ order: [], wide: {} });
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

  const isWide = (w: DashboardWidget) => layout?.wide[w.id] ?? !!w.wide;

  function move(id: string, to: number) {
    const ids = ordered.map((w) => w.id).filter((x) => x !== id);
    ids.splice(Math.max(0, Math.min(to, ids.length)), 0, id);
    save({ order: ids, wide: layout?.wide ?? {} });
  }

  if (!layout) return null;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
        {editing && (
          <>
            <span className="mr-auto text-xs text-muted-foreground">{t("dashLayout.hint")}</span>
            <Button variant="ghost" size="sm" onClick={() => save({ order: [], wide: {} })}>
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

      <div className="grid gap-4 xl:grid-cols-2">
        {ordered.map((w, i) => (
          <div
            key={w.id}
            className={cn(
              "relative min-w-0",
              isWide(w) && "xl:col-span-2",
              editing && "rounded-xl ring-2 ring-dashed ring-primary/30",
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
              <div className="absolute inset-x-2 -top-3 z-10 flex items-center justify-between gap-1">
                <span className="flex cursor-grab items-center gap-1 rounded-full border bg-card px-2 py-0.5 text-xs font-medium shadow-sm active:cursor-grabbing">
                  <GripVertical className="h-3.5 w-3.5 text-muted-foreground" />
                  {w.title}
                </span>
                <span className="flex items-center gap-0.5 rounded-full border bg-card px-1 shadow-sm">
                  <Button variant="ghost" size="icon" className="h-6 w-6" disabled={i === 0} onClick={() => move(w.id, i - 1)} aria-label={t("dashLayout.up")}>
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
                  <Button
                    variant="ghost"
                    size="icon"
                    className="hidden h-6 w-6 xl:inline-flex"
                    onClick={() => save({ order: ordered.map((x) => x.id), wide: { ...layout.wide, [w.id]: !isWide(w) } })}
                    title={isWide(w) ? t("dashLayout.half") : t("dashLayout.full")}
                    aria-label={isWide(w) ? t("dashLayout.half") : t("dashLayout.full")}
                  >
                    {isWide(w) ? <Columns2 className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
                  </Button>
                </span>
              </div>
            )}
            <div className={cn(editing && "pointer-events-none select-none")}>{w.node}</div>
          </div>
        ))}
      </div>
    </>
  );
}
