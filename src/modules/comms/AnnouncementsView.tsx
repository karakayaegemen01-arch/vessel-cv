"use client";

import { ChevronDown, Megaphone, Pin, PinOff, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import { formatDateTime } from "@/lib/utils";
import { audienceUsers } from "./audience";
import { deleteAnnouncement, publishAnnouncement, togglePin } from "./service";
import { targetLabel, VesselTargetPicker } from "./VesselTargetPicker";

/** Ofis: duyuru yayınlama ve okunma takibi */
export function AnnouncementsView() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [targets, setTargets] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const { data } = useRepoQuery(async (r) => {
    const [announcements, users, assignments, vessels] = await Promise.all([r.announcements.list(), r.users.list(), r.assignments.list(), r.vessels.list()]);
    return { announcements, users, assignments, vessels };
  }, []);
  if (!data || !user) return <Loading />;

  return (
    <>
      <PageHeader title={t("nav.announcements")} subtitle={t("announce.subtitle")} />
      <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>
              <Megaphone className="h-4 w-4 text-primary" />
              {t("announce.new")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                await publishAnnouncement({ title: title.trim(), body: body.trim(), pinned, vesselIds: targets }, user);
                setTitle("");
                setBody("");
                setPinned(false);
                setTargets([]);
                setBusy(false);
              }}
            >
              <Field label={t("announce.title")}>
                <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
              </Field>
              <Field label={t("announce.body")}>
                <Textarea required rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
              </Field>
              <Field label={t("comms.target")}>
                <VesselTargetPicker vessels={data.vessels} value={targets} onChange={setTargets} />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
                {t("announce.pin")}
              </label>
              <div className="flex justify-end">
                <Button type="submit" disabled={busy || !title.trim() || !body.trim()}>
                  <Send className="h-4 w-4" />
                  {t("announce.publish")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-3">
          {data.announcements.map((a) => {
            const audience = audienceUsers(data.users, data.assignments, a.vesselIds);
            const readers = audience.filter((u) => a.reads?.[u.id]);
            const unread = audience.filter((u) => !a.reads?.[u.id]);
            const pct = audience.length ? Math.round((readers.length / audience.length) * 100) : 0;
            return (
              <Card key={a.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-medium">
                      {a.pinned && <Pin className="h-3.5 w-3.5 text-primary" />}
                      {a.title[locale]}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(a.publishedAt, locale)} · {a.authorName ?? "—"} · {targetLabel(data.vessels, a.vesselIds, t("comms.allFleet"))}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" onClick={() => togglePin(a.id, !a.pinned)} title={a.pinned ? t("announce.unpin") : t("announce.pin")}>
                      {a.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => deleteAnnouncement(a.id)} title={t("common.delete")}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{a.body[locale]}</p>
                <button type="button" className="mt-3 flex w-full items-center gap-3 text-left" onClick={() => setOpen(open === a.id ? null : a.id)}>
                  <div className="h-2 flex-1 rounded-full bg-muted">
                    <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-xs text-muted-foreground">{t("comms.readCount", { n: readers.length, total: audience.length })}</span>
                  <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open === a.id ? "rotate-180" : ""}`} />
                </button>
                {open === a.id && (
                  <div className="mt-2 grid gap-3 text-xs sm:grid-cols-2">
                    <div>
                      <p className="mb-1 font-semibold text-emerald-700 dark:text-emerald-400">{t("comms.readers", { n: readers.length })}</p>
                      {readers.map((u) => (
                        <p key={u.id}>
                          {u.fullName} <span className="text-muted-foreground">· {formatDateTime(a.reads![u.id], locale)}</span>
                        </p>
                      ))}
                    </div>
                    <div>
                      <p className="mb-1 font-semibold text-amber-700 dark:text-amber-400">{t("comms.notRead", { n: unread.length })}</p>
                      <div className="flex flex-wrap gap-1">
                        {unread.map((u) => (
                          <Badge key={u.id}>{u.fullName}</Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </>
  );
}
