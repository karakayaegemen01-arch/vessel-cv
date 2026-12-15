"use client";

import { Paperclip, PenLine, Plus, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import { onboardAssignment, plannedAssignment } from "@/domain/rules/crew";
import type { AttachedFile } from "@/domain/types";
import { cn, formatDate, formatMoney } from "@/lib/utils";
import { AttachedFileViewer } from "@/modules/files/AttachedFileViewer";
import { accountVesselId } from "@/modules/fleet/masterAccess";
import { ExpenseEntryForm } from "./ExpenseEntryForm";
import { ExpenseStatusBadge } from "./ExpenseStatusBadge";
import { deleteOwnExpense } from "./service";

/** Mürettebat (kendi masrafları) ve gemi hesabı (gemideki personelin masrafları) için masraf ekranı */
export function MyExpensesView() {
  const { t, locale } = useI18n();
  const { user, role } = useSession();
  // self: kendi masrafı (mürettebat) · crew: gemi hesabının bir personel adına girdiği masraf
  const [adding, setAdding] = useState<"self" | "crew" | null>(null);
  const [viewing, setViewing] = useState<AttachedFile | null>(null);

  const { data } = useRepoQuery(async (r) => {
    const [crew, assignments, expenses] = await Promise.all([r.crew.list(), r.assignments.list(), r.travel.listExpenses()]);
    return { crew, assignments, expenses };
  }, []);
  if (!data || !user) return <Loading />;

  const isMaster = role === "vessel";
  const vesselId = isMaster ? accountVesselId(user, data.assignments) : null;
  const vesselCrewIds = new Set(
    data.assignments.filter((a) => a.vesselId === vesselId && (a.status === "onboard" || a.status === "planned")).map((a) => a.crewId),
  );
  // Gemi hesabının kişisel masrafı yoktur: yalnızca gemideki personel adına girer
  const selfOptions = isMaster ? [] : data.crew.filter((c) => c.id === user.crewMemberId);
  const otherCrew = isMaster ? data.crew.filter((c) => vesselCrewIds.has(c.id)) : [];
  const crewOptions = adding === "crew" ? otherCrew : selfOptions;
  const rows = data.expenses.filter((e) => (isMaster ? vesselCrewIds.has(e.crewId) || e.submittedByUserId === user.id : e.crewId === user.crewMemberId));
  const showName = isMaster;
  const name = (id: string) => {
    const c = data.crew.find((x) => x.id === id);
    return c ? `${c.firstName} ${c.lastName}` : "";
  };
  const approvedTotals = rows
    .filter((e) => e.status === "approved" || e.status === "partial")
    .reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.approvedCurrency!]: (acc[e.approvedCurrency!] ?? 0) + (e.approvedAmount ?? 0) }), {});

  return (
    <>
      <PageHeader
        title={isMaster ? t("nav.crewExpenses") : t("expenses.title")}
        subtitle={isMaster ? t("expenses.subtitleMaster") : t("expenses.subtitleCrew")}
        actions={
          <div className="flex flex-wrap gap-2">
            {isMaster && (
              <Button variant="outline" onClick={() => setAdding("crew")} disabled={otherCrew.length === 0}>
                <Users className="h-4 w-4" />
                {t("expenses.addForCrew")}
              </Button>
            )}
            {!isMaster && (
              <Button onClick={() => setAdding("self")} disabled={selfOptions.length === 0}>
                <Plus className="h-4 w-4" />
                {t("expenses.add")}
              </Button>
            )}
          </div>
        }
      />

      {Object.keys(approvedTotals).length > 0 && (
        <div className="mb-4 rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">{t("expenses.approvedTotal")}</p>
          <p className="mt-1 text-lg font-semibold text-emerald-700 dark:text-emerald-400">
            {Object.entries(approvedTotals)
              .map(([c, v]) => formatMoney(v, c, locale))
              .join(" · ")}
          </p>
        </div>
      )}

      <div className="space-y-3">
        {rows.length === 0 && <p className="text-sm text-muted-foreground">{showName ? t("expenses.noneCrew") : t("expenses.none")}</p>}
        {rows.map((e) => (
          <Card key={e.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium">
                  {t(`travel.categories.${e.category}`)} · {formatMoney(e.amount, e.currency, locale)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(e.date, locale)}
                  {showName && ` · ${name(e.crewId)}`}
                  {e.note && ` · ${e.note}`}
                </p>
              </div>
              <ExpenseStatusBadge status={e.status} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              {e.receipt ? (
                <Button variant="outline" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => setViewing(e.receipt!)}>
                  <Paperclip className="h-3.5 w-3.5" />
                  {t("docs.attachment")}
                </Button>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  <PenLine className="h-3 w-3" />
                  {t("expenses.manualBadge")}
                </span>
              )}
              {(e.status === "approved" || e.status === "partial") && (
                <span className="text-emerald-700 dark:text-emerald-400">
                  {t("expenses.approvedLine", { amount: formatMoney(e.approvedAmount ?? 0, e.approvedCurrency ?? e.currency, locale) })}
                </span>
              )}
              {e.reviewNote && <span className="text-muted-foreground">· {e.reviewNote}</span>}
              {e.status === "pending" && e.submittedByUserId === user.id && (
                <Button variant="ghost" size="sm" className="ml-auto h-7 px-2 text-xs" onClick={() => deleteOwnExpense(e.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("common.delete")}
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      {adding && (
        <Dialog
          open
          onClose={() => setAdding(null)}
          title={<p className="font-semibold">{adding === "crew" ? t("expenses.addForCrew") : t("expenses.add")}</p>}
        >
          <ExpenseEntryForm
            crewOptions={crewOptions}
            pickCrew={adding === "crew"}
            defaultCrewId={crewOptions[0]?.id ?? ""}
            assignmentFor={(id) => (plannedAssignment(id, data.assignments) ?? onboardAssignment(id, data.assignments))?.id}
            onCancel={() => setAdding(null)}
            onDone={() => setAdding(null)}
          />
        </Dialog>
      )}
      {viewing && <AttachedFileViewer file={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
