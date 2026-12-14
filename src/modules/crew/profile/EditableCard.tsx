"use client";

import { Pencil, Save, X } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/core/i18n/I18nProvider";

/** Görüntüleme ↔ düzenleme arasında geçen kart */
export function EditableCard({
  title,
  canEdit,
  view,
  form,
  onSave,
  onStartEdit,
}: {
  title: ReactNode;
  canEdit: boolean;
  view: ReactNode;
  form: ReactNode;
  onSave: () => Promise<void> | void;
  onStartEdit?: () => void;
}) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    await onSave();
    setBusy(false);
    setEditing(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {canEdit && !editing && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              onStartEdit?.();
              setEditing(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            {t("common.edit")}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {editing ? (
          <form onSubmit={submit} className="space-y-4">
            {form}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                <X className="h-4 w-4" />
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={busy}>
                <Save className="h-4 w-4" />
                {t("common.save")}
              </Button>
            </div>
          </form>
        ) : (
          view
        )}
      </CardContent>
    </Card>
  );
}

export function InfoGrid({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      {items.map(([k, v], i) => (
        <div key={i}>
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="font-medium">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
