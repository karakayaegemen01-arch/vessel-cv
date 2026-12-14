"use client";

import { Check, Paperclip, PenLine, Percent, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { AttachedFile, Assignment, CrewMember, TravelExpense, Vessel } from "@/domain/types";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { AttachedFileViewer } from "@/modules/files/AttachedFileViewer";
import { ExpenseStatusBadge } from "./ExpenseStatusBadge";
import { approveFull, approvePartial, rejectExpense } from "./service";

type Filter = "pending" | "done" | "all";

/** Ofis: kişi bazında gruplanmış masrafları tam / kısmi onaylar veya reddeder */
export function ExpenseReview({
  expenses: all,
  crew,
  assignments,
  vessels,
  vesselFilter = "",
}: {
  expenses: TravelExpense[];
  crew: CrewMember[];
  assignments: Assignment[];
  vessels: Vessel[];
  /** Boş: tüm gemiler */
  vesselFilter?: string;
}) {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const [filter, setFilter] = useState<Filter>("pending");
  const [viewing, setViewing] = useState<AttachedFile | null>(null);
  const [partial, setPartial] = useState<TravelExpense | null>(null);
  const [rejecting, setRejecting] = useState<TravelExpense | null>(null);
  const [form, setForm] = useState({ amount: "", currency: "EUR" as TravelExpense["currency"], reason: "" });
  const reviewer = user?.fullName ?? "";

  const vesselIdOf = (e: TravelExpense) =>
    (assignments.find((x) => x.id === e.assignmentId) ?? assignments.find((x) => x.crewId === e.crewId && (x.status === "onboard" || x.status === "planned")))
      ?.vesselId;
  // Kaptan, personelin kendi girdiği masrafın aynısını (aynı kişi, masraf türü, tutar ve para birimi) girdiyse
  // ofiste yalnızca personelinki görünür. Farklı tutar ya da türdeki masraflar ayrı masraf sayılır ve gösterilir.
  const selfEntered = (e: TravelExpense) => e.submittedByCrewId === e.crewId;
  const dupKey = (e: TravelExpense) => `${e.crewId}|${e.category}|${e.amount}|${e.currency}`;
  const ownKeys = new Set(all.filter(selfEntered).map(dupKey));
  const hidden = all.filter((e) => !selfEntered(e) && ownKeys.has(dupKey(e)) && e.status === "pending");
  const expenses = all.filter((e) => !hidden.includes(e) && (!vesselFilter || vesselIdOf(e) === vesselFilter));
  const rows = expenses.filter((e) => (filter === "pending" ? e.status === "pending" : filter === "done" ? e.status !== "pending" : true));
  const groups = Array.from(new Set(rows.map((e) => e.crewId))).map((crewId) => ({ crewId, items: rows.filter((e) => e.crewId === crewId) }));
  const person = (id: string) => crew.find((c) => c.id === id);
  const vesselOf = (e: TravelExpense) => {
    const a =
      assignments.find((x) => x.id === e.assignmentId) ?? assignments.find((x) => x.crewId === e.crewId && (x.status === "onboard" || x.status === "planned"));
    return a ? vessels.find((v) => v.id === a.vesselId)?.name : undefined;
  };
  const count = (f: Filter) => expenses.filter((e) => (f === "pending" ? e.status === "pending" : f === "done" ? e.status !== "pending" : true)).length;

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        {(["pending", "done", "all"] as Filter[]).map((f) => (
          <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>
            {t(`expenses.filters.${f}`)} ({count(f)})
          </Button>
        ))}
      </div>
      <p className="mb-3 text-xs text-muted-foreground">{t("expenses.reviewHint")}</p>
      {hidden.length > 0 && <p className="mb-3 text-xs text-muted-foreground">{t("expenses.hiddenDuplicates", { n: hidden.length })}</p>}

      <div className="space-y-4">
        {groups.length === 0 && <p className="text-sm text-muted-foreground">{t("common.noItems")}</p>}
        {groups.map(({ crewId, items }) => {
          const p = person(crewId);
          const pendingTotal = items
            .filter((e) => e.status === "pending")
            .reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.currency]: (acc[e.currency] ?? 0) + e.amount }), {});
          return (
            <Card key={crewId}>
              <CardHeader>
                <CardTitle>
                  {p ? `${p.firstName} ${p.lastName}` : crewId}
                  <span className="font-normal text-muted-foreground">· {items.length}</span>
                </CardTitle>
                <span className="text-xs text-muted-foreground">
                  {vesselOf(items[0])}
                  {Object.keys(pendingTotal).length > 0 &&
                    ` · ${t("expenses.pendingTotal")}: ${Object.entries(pendingTotal)
                      .map(([c, v]) => formatMoney(v, c, locale))
                      .join(" + ")}`}
                </span>
              </CardHeader>
              <CardContent className="divide-y p-0">
                {items.map((e) => (
                  <div key={e.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {t(`travel.categories.${e.category}`)} · {formatMoney(e.amount, e.currency, locale)}
                        <span className="ml-2 align-middle">
                          <ExpenseStatusBadge status={e.status} />
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(e.date, locale)}
                        {e.note && ` · ${e.note}`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("expenses.submittedBy", { name: e.submittedByName ?? "—", date: formatDateTime(e.createdAt, locale) })}
                      </p>
                      {(e.status === "approved" || e.status === "partial") && (
                        <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
                          {t("expenses.approvedLine", { amount: formatMoney(e.approvedAmount ?? 0, e.approvedCurrency ?? e.currency, locale) })} ·{" "}
                          {t("expenses.addedToPayroll")}
                        </p>
                      )}
                      {e.reviewNote && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {t("expenses.reason")}: {e.reviewNote}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {e.receipt ? (
                        <Button variant="outline" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => setViewing(e.receipt!)}>
                          <Paperclip className="h-3.5 w-3.5" />
                          {t("docs.attachment")}
                        </Button>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                          <PenLine className="h-3 w-3" />
                          {t("expenses.manualBadge")}
                        </span>
                      )}
                      {e.status === "pending" && (
                        <>
                          <Button size="sm" className="h-7 px-2 text-xs" onClick={() => approveFull(e, reviewer)}>
                            <Check className="h-3.5 w-3.5" />
                            {t("expenses.approveAll")}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={() => {
                              setForm({ amount: String(e.amount), currency: e.currency, reason: "" });
                              setPartial(e);
                            }}
                          >
                            <Percent className="h-3.5 w-3.5" />
                            {t("expenses.approvePart")}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs text-red-600"
                            onClick={() => {
                              setForm({ ...form, reason: "" });
                              setRejecting(e);
                            }}
                          >
                            <X className="h-3.5 w-3.5" />
                            {t("expenses.reject")}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {partial && (
        <Dialog open onClose={() => setPartial(null)} title={<p className="font-semibold">{t("expenses.approvePart")}</p>}>
          <form
            className="space-y-3"
            onSubmit={async (ev) => {
              ev.preventDefault();
              await approvePartial(partial, Number(form.amount), form.currency, form.reason.trim(), reviewer);
              setPartial(null);
            }}
          >
            <p className="text-sm text-muted-foreground">
              {t("expenses.requested")}: <span className="font-medium text-foreground">{formatMoney(partial.amount, partial.currency, locale)}</span>
            </p>
            <div className="grid grid-cols-[1fr,100px] gap-2">
              <Field label={t("expenses.approvedAmount")}>
                <Input type="number" min={0.01} step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
              </Field>
              <Field label={t("profile.currency")}>
                <Select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as TravelExpense["currency"] })}>
                  <option>EUR</option>
                  <option>USD</option>
                  <option>TRY</option>
                </Select>
              </Field>
            </div>
            <Field label={t("expenses.reason")}>
              <Textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setPartial(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={!form.reason.trim() || !Number(form.amount)}>
                {t("expenses.approvePart")}
              </Button>
            </div>
          </form>
        </Dialog>
      )}

      {rejecting && (
        <Dialog open onClose={() => setRejecting(null)} title={<p className="font-semibold">{t("expenses.reject")}</p>}>
          <Field label={t("expenses.reason")}>
            <Textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required />
          </Field>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRejecting(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!form.reason.trim()}
              onClick={async () => {
                await rejectExpense(rejecting, form.reason.trim(), reviewer);
                setRejecting(null);
              }}
            >
              {t("expenses.reject")}
            </Button>
          </div>
        </Dialog>
      )}
      {viewing && <AttachedFileViewer file={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
