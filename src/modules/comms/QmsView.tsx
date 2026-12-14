"use client";

import { Archive, ArchiveRestore, BellRing, BookOpenCheck, ChevronDown, Paperclip, Send, Upload } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import { can } from "@/core/rbac/permissions";
import type { AttachedFile } from "@/domain/types";
import { formatDateTime } from "@/lib/utils";
import { AttachedFileViewer } from "@/modules/files/AttachedFileViewer";
import { readAttachedFile } from "@/modules/files/fileUtils";
import { audienceUsers, vesselOfUser } from "./audience";
import { QmsAckList } from "./QmsAckList";
import { archiveQms, publishQms, remindQms } from "./service";
import { targetLabel, VesselTargetPicker } from "./VesselTargetPicker";

/** Ofis: QMS dokümanı yayınlama ve Okudum-Onayladım takip raporu. Kaptan bu sayfada kendi onay listesini görür. */
export function QmsView() {
  const { role } = useSession();
  if (!can(role, "qms.manage")) return <QmsAckList />;
  return <QmsManage />;
}

function QmsManage() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const [form, setForm] = useState({ code: "", title: "", revision: "Rev. 0", summary: "" });
  const [file, setFile] = useState<AttachedFile | null>(null);
  const [targets, setTargets] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [vesselFilter, setVesselFilter] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [viewing, setViewing] = useState<AttachedFile | null>(null);

  const { data } = useRepoQuery(async (r) => {
    const [docs, users, assignments, vessels] = await Promise.all([r.qms.list(), r.users.list(), r.assignments.list(), r.vessels.list()]);
    return { docs, users, assignments, vessels };
  }, []);
  if (!data || !user) return <Loading />;

  const vesselName = (id: string | null) => data.vessels.find((v) => v.id === id)?.name ?? "—";
  const docs = data.docs.filter((d) => !!d.archived === showArchived);

  return (
    <>
      <PageHeader title={t("nav.qms")} subtitle={t("qmsDocs.subtitle")} />
      <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>
              <BookOpenCheck className="h-4 w-4 text-primary" />
              {t("qmsDocs.new")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                await publishQms({ ...form, file: file ?? undefined, vesselIds: targets }, user);
                setForm({ code: "", title: "", revision: "Rev. 0", summary: "" });
                setFile(null);
                setTargets([]);
                setBusy(false);
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("qmsDocs.code")}>
                  <Input required value={form.code} placeholder="SMS-OP-07" onChange={(e) => setForm({ ...form, code: e.target.value })} />
                </Field>
                <Field label={t("qmsDocs.revision")}>
                  <Input required value={form.revision} onChange={(e) => setForm({ ...form, revision: e.target.value })} />
                </Field>
              </div>
              <Field label={t("qmsDocs.title")}>
                <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </Field>
              <Field label={t("qmsDocs.summary")}>
                <Textarea required value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
              </Field>
              <Field label={t("qmsDocs.file")}>
                <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-2.5 text-sm hover:bg-muted">
                  <Upload className="h-4 w-4 text-primary" />
                  <span className="truncate">{file ? file.name : t("myDocs.pickFile")}</span>
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setFile(await readAttachedFile(f));
                    }}
                  />
                </label>
              </Field>
              <Field label={t("comms.target")}>
                <VesselTargetPicker vessels={data.vessels} value={targets} onChange={setTargets} />
              </Field>
              <div className="flex justify-end">
                <Button type="submit" disabled={busy}>
                  <Send className="h-4 w-4" />
                  {t("qmsDocs.publish")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select className="w-48" value={vesselFilter} onChange={(e) => setVesselFilter(e.target.value)}>
              <option value="">{t("contracts.allVessels")}</option>
              {data.vessels.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </Select>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
              {t("qmsDocs.showArchived")}
            </label>
          </div>
          {docs.map((d) => {
            const audience = audienceUsers(data.users, data.assignments, d.vesselIds).filter(
              (u) => !vesselFilter || vesselOfUser(u, data.assignments) === vesselFilter,
            );
            const acked = audience.filter((u) => d.acks[u.id]);
            const waiting = audience.filter((u) => !d.acks[u.id]);
            const pct = audience.length ? Math.round((acked.length / audience.length) * 100) : 0;
            return (
              <Card key={d.id} className="p-4" data-qms={d.code}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {d.code} · {d.title} <span className="text-xs text-muted-foreground">({d.revision})</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(d.publishedAt, locale)} · {d.publishedBy ?? "—"} · {targetLabel(data.vessels, d.vesselIds, t("comms.allFleet"))}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {d.file && (
                      <Button variant="ghost" size="icon" onClick={() => setViewing(d.file!)} title={t("qmsDocs.open")}>
                        <Paperclip className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => archiveQms(d.id, !d.archived)}
                      title={d.archived ? t("qmsDocs.unarchive") : t("qmsDocs.archive")}
                    >
                      {d.archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{d.summary}</p>
                <button type="button" className="mt-3 flex w-full items-center gap-3 text-left" onClick={() => setOpen(open === d.id ? null : d.id)}>
                  <div className="h-2 flex-1 rounded-full bg-muted">
                    <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-xs text-muted-foreground">{t("qmsDocs.ackCount", { n: acked.length, total: audience.length })}</span>
                  <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open === d.id ? "rotate-180" : ""}`} />
                </button>
                {open === d.id && (
                  <div className="mt-3">
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-muted-foreground">
                        <tr className="border-b">
                          <th className="py-1.5 pr-3 font-medium">{t("qmsDocs.person")}</th>
                          <th className="py-1.5 pr-3 font-medium">{t("assign.vessel")}</th>
                          <th className="py-1.5 font-medium">{t("qmsDocs.state")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...waiting, ...acked].map((u) => (
                          <tr key={u.id} className="border-b last:border-0">
                            <td className="py-1.5 pr-3">{u.fullName}</td>
                            <td className="py-1.5 pr-3 text-muted-foreground">{vesselName(vesselOfUser(u, data.assignments))}</td>
                            <td className="py-1.5">
                              {d.acks[u.id] ? (
                                <Badge tone="green">{t("qmsDocs.ackedAt", { date: formatDateTime(d.acks[u.id], locale) })}</Badge>
                              ) : (
                                <Badge tone="yellow">{t("qmsDocs.awaiting")}</Badge>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {waiting.length > 0 && (
                      <div className="mt-3 flex justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            remindQms(
                              d.id,
                              waiting.map((u) => u.id),
                            )
                          }
                        >
                          <BellRing className="h-3.5 w-3.5" />
                          {t("qmsDocs.remind", { n: waiting.length })}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
          {docs.length === 0 && <p className="text-sm text-muted-foreground">{t("common.noItems")}</p>}
        </div>
      </div>
      {viewing && <AttachedFileViewer file={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
