"use client";

import { Paperclip, Plane, Plus, Receipt, Trash2 } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { AttachedFile } from "@/domain/types";
import { cn, formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { AttachedFileViewer } from "@/modules/files/AttachedFileViewer";
import { ExpenseForm } from "./ExpenseForm";
import { removeExpense, removeTicket } from "./service";
import { TicketForm } from "./TicketForm";

export function TravelView() {
  const { t, locale } = useI18n();
  const [tab, setTab] = useState<"tickets" | "expenses">("tickets");
  const [form, setForm] = useState<"ticket" | "expense" | null>(null);
  const [viewing, setViewing] = useState<AttachedFile | null>(null);

  const { data } = useRepoQuery(async (r) => {
    const [crew, ranks, vessels, assignments, tickets, expenses] = await Promise.all([
      r.crew.list(),
      r.reference.listRanks(),
      r.vessels.list(),
      r.assignments.list(),
      r.travel.listTickets(),
      r.travel.listExpenses(),
    ]);
    return { crew, ranks, vessels, assignments, tickets, expenses };
  }, []);
  if (!data) return <Loading />;

  const name = (id: string) => {
    const c = data.crew.find((x) => x.id === id);
    return c ? `${c.firstName} ${c.lastName}` : "—";
  };
  const vesselOf = (assignmentId?: string) => {
    const a = data.assignments.find((x) => x.id === assignmentId);
    return a ? data.vessels.find((v) => v.id === a.vesselId)?.name ?? "" : "";
  };
  const tickets = [...data.tickets].sort((a, b) => b.departureAt.localeCompare(a.departureAt));
  const totals = data.expenses.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.currency]: (acc[e.currency] ?? 0) + e.amount }), {});
  const ticketTotals = data.tickets.reduce<Record<string, number>>((acc, tk) => (tk.price ? { ...acc, [tk.currency ?? "EUR"]: (acc[tk.currency ?? "EUR"] ?? 0) + tk.price } : acc), {});
  const nowIso = new Date().toISOString();

  return (
    <>
      <PageHeader
        title={t("travel.title")}
        subtitle={t("travel.subtitle")}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setForm("expense")}>
              <Receipt className="h-4 w-4" />
              {t("travel.newExpense")}
            </Button>
            <Button onClick={() => setForm("ticket")}>
              <Plus className="h-4 w-4" />
              {t("travel.newTicket")}
            </Button>
          </div>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">{t("travel.upcomingFlights")}</p>
          <p className="mt-1 text-2xl font-semibold">{data.tickets.filter((x) => x.departureAt >= nowIso).length}</p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">{t("travel.ticketTotal")}</p>
          <p className="mt-1 text-lg font-semibold">
            {Object.entries(ticketTotals).map(([c, v]) => formatMoney(v, c, locale)).join(" · ") || "—"}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">{t("travel.expenseTotal")}</p>
          <p className="mt-1 text-lg font-semibold">{Object.entries(totals).map(([c, v]) => formatMoney(v, c, locale)).join(" · ") || "—"}</p>
        </div>
      </div>

      <div className="mb-3 flex gap-1 border-b">
        {(["tickets", "expenses"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={cn(
              "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm",
              tab === k ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {k === "tickets" ? <Plane className="h-4 w-4" /> : <Receipt className="h-4 w-4" />}
            {t(`travel.tabs.${k}`)} ({k === "tickets" ? data.tickets.length : data.expenses.length})
          </button>
        ))}
      </div>

      {tab === "tickets" ? (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">{t("contracts.crew")}</th>
                <th className="px-4 py-2.5 font-medium">{t("travel.direction")}</th>
                <th className="px-4 py-2.5 font-medium">{t("travel.flight")}</th>
                <th className="px-4 py-2.5 font-medium">{t("travel.departure")}</th>
                <th className="px-4 py-2.5 font-medium">PNR</th>
                <th className="px-4 py-2.5 font-medium">{t("travel.price")}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {tickets.map((tk) => (
                <tr key={tk.id} className={tk.departureAt < nowIso ? "text-muted-foreground" : ""}>
                  <td className="px-4 py-2.5">
                    <p className="whitespace-nowrap font-medium text-foreground">{name(tk.crewId)}</p>
                    <p className="text-xs text-muted-foreground">{vesselOf(tk.assignmentId)}</p>
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge tone={tk.direction === "joining" ? "blue" : "orange"}>{t(`travel.${tk.direction}`)}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <p className="font-medium">
                      {tk.fromAirport} → {tk.toAirport}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {tk.airline} · {tk.flightNo}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">{formatDateTime(tk.departureAt, locale)}</td>
                  <td className="px-4 py-2.5 font-mono">{tk.pnr}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{tk.price ? formatMoney(tk.price, tk.currency ?? "EUR", locale) : "—"}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-right">
                    {tk.file && (
                      <Button variant="outline" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => setViewing(tk.file!)}>
                        <Paperclip className="h-3.5 w-3.5" />
                        {t("docs.attachment")}
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={t("common.delete")} onClick={() => removeTicket(tk.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">{t("contracts.crew")}</th>
                <th className="px-4 py-2.5 font-medium">{t("travel.category")}</th>
                <th className="px-4 py-2.5 font-medium">{t("travel.date")}</th>
                <th className="px-4 py-2.5 font-medium">{t("travel.amount")}</th>
                <th className="px-4 py-2.5 font-medium">{t("travel.note")}</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.expenses.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-2.5">
                    <p className="whitespace-nowrap font-medium">{name(e.crewId)}</p>
                    <p className="text-xs text-muted-foreground">{vesselOf(e.assignmentId)}</p>
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge>{t(`travel.categories.${e.category}`)}</Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">{formatDate(e.date, locale)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-medium">{formatMoney(e.amount, e.currency, locale)}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {e.note}
                    {e.receiptName && (
                      <span className="ml-1 inline-flex items-center gap-1 text-xs">
                        <Paperclip className="h-3 w-3" />
                        {e.receiptName}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-right">
                    <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={t("common.delete")} onClick={() => removeExpense(e.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {form === "ticket" && (
        <Dialog open onClose={() => setForm(null)} title={<p className="font-semibold">{t("travel.newTicket")}</p>}>
          <TicketForm {...data} onCancel={() => setForm(null)} onDone={() => { setForm(null); setTab("tickets"); }} />
        </Dialog>
      )}
      {form === "expense" && (
        <Dialog open onClose={() => setForm(null)} title={<p className="font-semibold">{t("travel.newExpense")}</p>}>
          <ExpenseForm {...data} onCancel={() => setForm(null)} onDone={() => { setForm(null); setTab("expenses"); }} />
        </Dialog>
      )}
      {viewing && <AttachedFileViewer file={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
