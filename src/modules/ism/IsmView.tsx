"use client";

import { CheckCheck, Paperclip, Plus, Send, Undo2 } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { AttachedFile, IsmDocument, IsmPeriod } from "@/domain/types";
import { daysUntil, formatDate, formatDateTime, todayIso } from "@/lib/utils";
import { AttachedFileViewer } from "@/modules/files/AttachedFileViewer";
import { readAttachedFile } from "@/modules/files/fileUtils";
import { masterOnboardVesselId } from "@/modules/fleet/masterAccess";
import { addIsmForm, isOverdue, returnIsm, reviewIsm, submitIsm } from "./service";

type View = "open" | "overdue" | "submitted" | "reviewed" | "all";
const PERIODS: IsmPeriod[] = ["weekly", "monthly", "quarterly", "voyage"];

function statusOf(d: IsmDocument): { key: string; tone: BadgeTone } {
  if (isOverdue(d)) return { key: "overdue", tone: "red" };
  if (d.status === "pending") return { key: "pending", tone: "yellow" };
  if (d.status === "submitted") return { key: "submitted", tone: "blue" };
  return { key: "reviewed", tone: "green" };
}

export function IsmView() {
  const { t, locale } = useI18n();
  const { role, user } = useSession();
  const isMaster = role === "master";
  const [view, setView] = useState<View>("open");
  const [vesselFilter, setVesselFilter] = useState("");
  const [submitting, setSubmitting] = useState<IsmDocument | null>(null);
  const [returning, setReturning] = useState<IsmDocument | null>(null);
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<AttachedFile | null>(null);
  const [file, setFile] = useState<AttachedFile | undefined>();
  const [note, setNote] = useState("");
  const [newForm, setNewForm] = useState({ vesselId: "", code: "SMS-", tr: "", en: "", period: "monthly" as IsmPeriod, dueDate: todayIso() });

  const { data } = useRepoQuery(async (r) => {
    const [docs, vessels, assignments] = await Promise.all([r.ism.list(), r.vessels.list(), r.assignments.list()]);
    return { docs, vessels, assignments };
  }, []);
  if (!data) return <Loading />;

  const masterVessel = isMaster ? masterOnboardVesselId(user, data.assignments) : null;
  if (isMaster && !masterVessel) return <p className="text-sm text-muted-foreground">{t("fleet.masterNotOnboard")}</p>;
  const scoped = data.docs.filter((d) => (isMaster ? d.vesselId === masterVessel : !vesselFilter || d.vesselId === vesselFilter));
  const rows = scoped
    .filter((d) => {
      if (view === "all") return true;
      if (view === "open") return d.status === "pending";
      if (view === "overdue") return isOverdue(d);
      return d.status === view;
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const count = (v: View) =>
    scoped.filter((d) => (v === "open" ? d.status === "pending" : v === "overdue" ? isOverdue(d) : v === "all" ? true : d.status === v)).length;
  const vesselName = (id: string) => data.vessels.find((v) => v.id === id)?.name ?? "";

  return (
    <>
      <PageHeader
        title={t("ism.title")}
        subtitle={isMaster ? vesselName(masterVessel!) : t("ism.subtitle")}
        actions={
          !isMaster && (
            <Button
              onClick={() => {
                setNewForm({ ...newForm, vesselId: data.vessels[0]?.id ?? "" });
                setAdding(true);
              }}
            >
              <Plus className="h-4 w-4" />
              {t("ism.newForm")}
            </Button>
          )
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {(["open", "overdue", "submitted", "reviewed", "all"] as View[]).map((v) => (
          <Button key={v} size="sm" variant={view === v ? "default" : "outline"} onClick={() => setView(v)}>
            {t(`ism.views.${v}`)} ({count(v)})
          </Button>
        ))}
        {!isMaster && (
          <Select className="h-8 w-auto" value={vesselFilter} onChange={(e) => setVesselFilter(e.target.value)}>
            <option value="">{t("contracts.allVessels")}</option>
            {data.vessels.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </Select>
        )}
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">{t("ism.form")}</th>
              {!isMaster && <th className="px-4 py-2.5 font-medium">{t("profile.vessel")}</th>}
              <th className="px-4 py-2.5 font-medium">{t("ism.period")}</th>
              <th className="px-4 py-2.5 font-medium">{t("ism.due")}</th>
              <th className="px-4 py-2.5 font-medium">{t("contracts.status")}</th>
              <th className="px-4 py-2.5 font-medium">{t("ism.submitted")}</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((d) => {
              const st = statusOf(d);
              const left = daysUntil(d.dueDate);
              return (
                <tr key={d.id}>
                  <td className="px-4 py-2.5">
                    <p className="font-medium">{d.title[locale]}</p>
                    <p className="font-mono text-xs text-muted-foreground">{d.code}</p>
                    {d.returnNote && d.status === "pending" && <p className="mt-1 text-xs text-red-600">↩ {d.returnNote}</p>}
                  </td>
                  {!isMaster && <td className="whitespace-nowrap px-4 py-2.5">{vesselName(d.vesselId)}</td>}
                  <td className="px-4 py-2.5">{t(`ism.periods.${d.period}`)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    {formatDate(d.dueDate, locale)}
                    {d.status === "pending" && (
                      <span className={`block text-xs ${left < 0 ? "text-red-600" : "text-muted-foreground"}`}>
                        {left < 0 ? t("ism.lateBy", { n: -left }) : t("ism.daysLeft", { n: left })}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge tone={st.tone}>{t(`ism.status.${st.key}`)}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">
                    {d.submittedAt ? (
                      <>
                        <p>{formatDateTime(d.submittedAt, locale)}</p>
                        <p>{d.submittedBy}</p>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-right">
                    <div className="flex justify-end gap-1">
                      {(d.file || d.fileName) && (
                        <Button variant="outline" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => setViewing(d.file ?? { name: d.fileName! })}>
                          <Paperclip className="h-3.5 w-3.5" />
                          {t("docs.attachment")}
                        </Button>
                      )}
                      {d.status === "pending" && (
                        <Button
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            setFile(undefined);
                            setNote("");
                            setSubmitting(d);
                          }}
                        >
                          <Send className="h-3.5 w-3.5" />
                          {t("ism.submit")}
                        </Button>
                      )}
                      {!isMaster && d.status === "submitted" && (
                        <>
                          <Button size="sm" className="h-7 px-2 text-xs" onClick={() => reviewIsm(d)}>
                            <CheckCheck className="h-3.5 w-3.5" />
                            {t("ism.approve")}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() => {
                              setNote("");
                              setReturning(d);
                            }}
                          >
                            <Undo2 className="h-3.5 w-3.5" />
                            {t("ism.return")}
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                  {t("common.noItems")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
      <p className="mt-2 text-xs text-muted-foreground">{t("ism.hint")}</p>

      {submitting && (
        <Dialog
          open
          onClose={() => setSubmitting(null)}
          title={
            <p className="font-semibold">
              {t("ism.submit")} · {submitting.code}
            </p>
          }
        >
          <p className="mb-3 text-sm">{submitting.title[locale]}</p>
          <div className="space-y-3">
            <Field label={t("ism.file")}>
              <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-dashed bg-card px-3 text-sm text-muted-foreground hover:bg-muted">
                <Paperclip className="h-4 w-4" />
                <span className="truncate">{file ? file.name : t("contracts.chooseFile")}</span>
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const x = e.target.files?.[0];
                    if (x) setFile(await readAttachedFile(x));
                  }}
                />
              </label>
            </Field>
            <Field label={t("travel.note")}>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSubmitting(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!file}
              onClick={async () => {
                await submitIsm(submitting, user?.fullName ?? "", file, note);
                setSubmitting(null);
              }}
            >
              <Send className="h-4 w-4" />
              {t("ism.submit")}
            </Button>
          </div>
        </Dialog>
      )}

      {returning && (
        <Dialog
          open
          onClose={() => setReturning(null)}
          title={
            <p className="font-semibold">
              {t("ism.return")} · {returning.code}
            </p>
          }
        >
          <Field label={t("ism.returnReason")}>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} required />
          </Field>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setReturning(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!note.trim()}
              onClick={async () => {
                await returnIsm(returning, note.trim());
                setReturning(null);
              }}
            >
              {t("ism.return")}
            </Button>
          </div>
        </Dialog>
      )}

      {adding && (
        <Dialog open onClose={() => setAdding(false)} title={<p className="font-semibold">{t("ism.newForm")}</p>}>
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={async (e) => {
              e.preventDefault();
              await addIsmForm({
                vesselId: newForm.vesselId,
                code: newForm.code.toUpperCase(),
                title: { tr: newForm.tr, en: newForm.en || newForm.tr },
                period: newForm.period,
                dueDate: newForm.dueDate,
              });
              setAdding(false);
            }}
          >
            <Field label={t("profile.vessel")}>
              <Select value={newForm.vesselId} onChange={(e) => setNewForm({ ...newForm, vesselId: e.target.value })}>
                {data.vessels.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("ism.code")}>
              <Input value={newForm.code} onChange={(e) => setNewForm({ ...newForm, code: e.target.value })} required />
            </Field>
            <Field label={t("ism.titleTr")} className="sm:col-span-2">
              <Input value={newForm.tr} onChange={(e) => setNewForm({ ...newForm, tr: e.target.value })} required />
            </Field>
            <Field label={t("ism.titleEn")} className="sm:col-span-2">
              <Input value={newForm.en} onChange={(e) => setNewForm({ ...newForm, en: e.target.value })} />
            </Field>
            <Field label={t("ism.period")}>
              <Select value={newForm.period} onChange={(e) => setNewForm({ ...newForm, period: e.target.value as IsmPeriod })}>
                {PERIODS.map((p) => (
                  <option key={p} value={p}>
                    {t(`ism.periods.${p}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("ism.due")}>
              <Input type="date" value={newForm.dueDate} onChange={(e) => setNewForm({ ...newForm, dueDate: e.target.value })} required />
            </Field>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit">{t("common.save")}</Button>
            </div>
          </form>
        </Dialog>
      )}

      {viewing && <AttachedFileViewer file={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
