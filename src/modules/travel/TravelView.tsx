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
import { ExpenseReview } from "@/modules/expenses/ExpenseReview";
import { removeTicket } from "./service";
import { TicketForm } from "./TicketForm";

export function TravelView() {
  const { t, locale } = useI18n();
  const [tab, setTab] = useState<"tickets" | "expenses">("tickets");
  const [form, setForm] = useState<"ticket" | null>(null);
  const [viewing, setViewing] = useState<AttachedFile | null>(null);
  const [vesselFilter, setVesselFilter] = useState("");
  const [ticketFilter, setTicketFilter] = useState<"upcoming" | "past" | "all">("upcoming");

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
    return a ? (data.vessels.find((v) => v.id === a.vesselId)?.name ?? "") : "";
  };
  const nowIso = new Date().toISOString();
  const ticketVessel = (assignmentId?: string) => data.assignments.find((x) => x.id === assignmentId)?.vesselId;
  const vesselTickets = data.tickets.filter((tk) => !vesselFilter || ticketVessel(tk.assignmentId) === vesselFilter);
  const ticketCount = (f: typeof ticketFilter) =>
    vesselTickets.filter((tk) => (f === "upcoming" ? tk.departureAt >= nowIso : f === "past" ? tk.departureAt < nowIso : true)).length;
  const tickets = vesselTickets
    .filter((tk) => (ticketFilter === "upcoming" ? tk.departureAt >= nowIso : ticketFilter === "past" ? tk.departureAt < nowIso : true))
    .sort((a, b) => (ticketFilter === "upcoming" ? a.departureAt.localeCompare(b.departureAt) : b.departureAt.localeCompare(a.departureAt)));
  const totals = data.expenses
    .filter((e) => e.status === "approved" || e.status === "partial")
    .reduce<
      Record<string, number>
    >((acc, e) => ({ ...acc, [e.approvedCurrency ?? e.currency]: (acc[e.approvedCurrency ?? e.currency] ?? 0) + (e.approvedAmount ?? 0) }), {});
  const pendingExpenses = data.expenses.filter((e) => e.status === "pending").length;
  const ticketTotals = data.tickets.reduce<Record<string, number>>(
    (acc, tk) => (tk.price ? { ...acc, [tk.currency ?? "EUR"]: (acc[tk.currency ?? "EUR"] ?? 0) + tk.price } : acc),
    {},
  );

  return (
    <>
      <PageHeader
        title={t("travel.title")}
        subtitle={t("travel.subtitle")}
        actions={
          <Button onClick={() => setForm("ticket")}>
            <Plus className="h-4 w-4" />
            {t("travel.newTicket")}
          </Button>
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
            {Object.entries(ticketTotals)
              .map(([c, v]) => formatMoney(v, c, locale))
              .join(" · ") || "—"}
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs text-muted-foreground">
            {t("travel.expenseTotal")} · <span className="text-amber-600">{t("expenses.pendingCount", { n: pendingExpenses })}</span>
          </p>
          <p className="mt-1 text-lg font-semibold">
            {Object.entries(totals)
              .map(([c, v]) => formatMoney(v, c, locale))
              .join(" · ") || "—"}
          </p>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-end justify-between gap-2 border-b">
        <div className="flex gap-1">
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
              {t(`travel.tabs.${k}`)}
            </button>
          ))}
        </div>
        <select
          aria-label={t("travel.vesselFilter")}
          className="mb-1.5 h-8 rounded-md border bg-card px-2 text-sm"
          value={vesselFilter}
          onChange={(e) => setVesselFilter(e.target.value)}
        >
          <option value="">{t("contracts.allVessels")}</option>
          {data.vessels.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </div>

      {tab === "tickets" ? (
        <>
          <div className="mb-3 flex flex-wrap gap-2">
            {(["upcoming", "past", "all"] as const).map((f) => (
              <Button key={f} size="sm" variant={ticketFilter === f ? "default" : "outline"} onClick={() => setTicketFilter(f)}>
                {t(`travel.ticketFilters.${f}`)} ({ticketCount(f)})
              </Button>
            ))}
          </div>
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
            {tickets.length === 0 && <p className="p-4 text-sm text-muted-foreground">{t("common.noItems")}</p>}
          </Card>
        </>
      ) : (
        <ExpenseReview expenses={data.expenses} crew={data.crew} assignments={data.assignments} vessels={data.vessels} vesselFilter={vesselFilter} />
      )}

      {form === "ticket" && (
        <Dialog open onClose={() => setForm(null)} title={<p className="font-semibold">{t("travel.newTicket")}</p>}>
          <TicketForm
            {...data}
            onCancel={() => setForm(null)}
            onDone={() => {
              setForm(null);
              setTab("tickets");
            }}
          />
        </Dialog>
      )}
      {viewing && <AttachedFileViewer file={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
