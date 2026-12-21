"use client";

import { CheckCircle2, ChevronRight, FileDown, Paperclip, ShieldCheck, Wallet } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { SeaScene } from "@/components/brand/SeaScene";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import { computePeriod, currentPeriod } from "@/domain/rules/payroll";
import type { Payslip } from "@/domain/types";
import { AttachedFileViewer } from "@/modules/files/AttachedFileViewer";
import { downloadPayslipPdf } from "./pdf";
import { maskIban, money2, PaymentBadge, PayslipCard } from "./PayslipCard";
import { ConfirmCell } from "./PayrollListTable";
import { confirmPayslip, periodLabel } from "./service";

/** Mürettebat portalı: Cüzdan (yayınlanan bordrolar, allotment, bu ayın tahmini) */
export function WalletView() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const crewId = user?.crewMemberId ?? "";
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [showEstimate, setShowEstimate] = useState(false);
  const [viewFile, setViewFile] = useState(false);

  const { data } = useRepoQuery(
    async (r) => {
      const [member, slips, ranks, vessels, assignments, contracts, items] = await Promise.all([
        r.crew.getById(crewId),
        r.payroll.listPayslips({ crewId }),
        r.reference.listRanks(),
        r.vessels.list({ includeArchived: true }),
        r.assignments.list({ crewId }),
        r.contracts.list({ crewId }),
        r.payroll.listItems({ crewId, period: currentPeriod() }),
      ]);
      return { member, slips, ranks, vessels, assignments, contracts, items };
    },
    [crewId],
  );
  if (!data) return <Loading />;
  const { member, slips } = data;
  const open: Payslip | null = slips.find((s) => s.id === openId) ?? null;
  const setOpen = (s: Payslip | null) => setOpenId(s?.id ?? null);
  const toConfirm = slips.filter((s) => !s.crewConfirm);

  async function confirm(s: Payslip) {
    if (!user) return;
    setConfirming(true);
    await confirmPayslip(s, user);
    setConfirming(false);
  }

  const cur = currentPeriod();
  const estimate =
    member && !slips.some((s) => s.period === cur)
      ? computePeriod(cur, { crew: [member], assignments: data.assignments, contracts: data.contracts, ranks: data.ranks, items: data.items })[0]
      : undefined;

  const last = slips[0];
  const year = cur.slice(0, 4);
  const ytd = new Map<string, number>();
  slips.filter((s) => s.period.startsWith(year)).forEach((s) => ytd.set(s.currency, (ytd.get(s.currency) ?? 0) + s.net));
  const ctx = (s: { rankId: string; vesselId: string }) => ({
    crew: member ?? undefined,
    rank: data.ranks.find((r) => r.id === s.rankId),
    vessel: data.vessels.find((v) => v.id === s.vesselId),
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("nav.wallet")}</h1>

      <div className="relative overflow-hidden rounded-sm bg-ink p-4 text-white">
        <div className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-60">
          <SeaScene ship={false} />
          <div className="absolute inset-0 bg-gradient-to-r from-ink to-transparent" />
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-primary" />
        <div className="relative">
          <p className="flex items-center gap-2 text-sm text-ink-muted">
            <Wallet className="h-3.5 w-3.5" />
            {last ? t("wallet.lastNet", { p: periodLabel(last.period, locale) }) : t("wallet.noSlips")}
          </p>
          {last && <p className="mt-2 font-display text-5xl font-light leading-none tabular-nums">{money2(last.net, last.currency, locale)}</p>}
          {ytd.size > 0 && (
            <p className="mt-3 text-sm text-ink-muted">
              {t("wallet.ytd", { y: year })}: {[...ytd.entries()].map(([c, v]) => money2(v, c, locale)).join(" + ")}
            </p>
          )}
        </div>
      </div>

      {toConfirm.map((s) => (
        <button
          key={s.id}
          onClick={() => setOpen(s)}
          className="flex w-full items-center gap-3 rounded-sm border-2 border-primary bg-primary/5 p-4 text-left hover:bg-primary/10"
        >
          <ShieldCheck className="h-6 w-6 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{t("wallet.confirmCta", { p: periodLabel(s.period, locale) })}</p>
            <p className="text-xs text-muted-foreground">{t("wallet.confirmCtaHint")}</p>
          </div>
          <span className="font-display text-xl font-bold tabular-nums">{money2(s.net, s.currency, locale)}</span>
        </button>
      ))}

      {estimate && (
        <button
          onClick={() => setShowEstimate(true)}
          className="flex w-full items-center justify-between gap-3 rounded-sm border border-dashed bg-card p-4 text-left hover:bg-muted/50"
        >
          <div>
            <p className="text-sm font-semibold">{t("wallet.estimate", { p: periodLabel(cur, locale) })}</p>
            <p className="text-xs text-muted-foreground">{t("wallet.estimateHint")}</p>
          </div>
          <span className="font-display text-xl font-bold tabular-nums">{money2(estimate.net, estimate.currency, locale)}</span>
        </button>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("wallet.slips")}</CardTitle>
        </CardHeader>
        {slips.length === 0 ? (
          <CardContent className="text-sm text-muted-foreground">{t("wallet.noSlips")}</CardContent>
        ) : (
          <ul className="divide-y">
            {slips.map((s) => (
              <li key={s.id}>
                <button onClick={() => setOpen(s)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/40">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold capitalize">{periodLabel(s.period, locale)}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {ctx(s).vessel?.name} • {t("payroll.daysValue", { n: s.days })}
                    </p>
                    {s.crewConfirm ? (
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        {t("wallet.confirmed")}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-xs font-semibold text-primary">{t("wallet.needsConfirm")}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{money2(s.net, s.currency, locale)}</p>
                    <PaymentBadge
                      status={
                        s.toCrew.status === "paid" && (!s.allotment || s.allotment.status === "paid")
                          ? "paid"
                          : s.toCrew.status === "failed" || s.allotment?.status === "failed"
                            ? "failed"
                            : "scheduled"
                      }
                    />
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {member?.allotment && (
        <Card>
          <CardHeader>
            <CardTitle>{t("wallet.allotment")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>
              <span className="font-semibold">{member.allotment.recipientName}</span> • %{member.allotment.percent}
            </p>
            <p className="text-muted-foreground">
              {member.allotment.bankName} • {maskIban(member.allotment.iban)}
            </p>
            <p className="text-xs text-muted-foreground">{t("wallet.allotmentHint")}</p>
          </CardContent>
        </Card>
      )}

      <Dialog open={!!open} onClose={() => setOpen(null)} title={<span className="font-display text-lg font-bold">{t("payroll.slipTitle")}</span>}>
        {open && (
          <div className="space-y-4">
            <PayslipCard slip={open} {...ctx(open)} maskBank />
            {open.crewConfirm ? (
              <div className="flex items-center gap-2 rounded-sm border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <ConfirmCell slip={open} />
              </div>
            ) : (
              <div className="space-y-2 rounded-sm border-2 border-primary p-3">
                <p className="text-sm">{t("wallet.confirmText")}</p>
                <Button className="w-full" onClick={() => confirm(open)} disabled={confirming}>
                  <ShieldCheck className="h-4 w-4" />
                  {t("wallet.confirmButton")}
                </Button>
                <p className="text-xs text-muted-foreground">{t("wallet.confirmMissing")}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2 border-t pt-3">
              <Button onClick={() => downloadPayslipPdf(open, ctx(open))}>
                <FileDown className="h-4 w-4" />
                {t("payroll.pdf")}
              </Button>
              {open.file && (
                <Button variant="outline" onClick={() => setViewFile(true)}>
                  <Paperclip className="h-4 w-4" />
                  {t("wallet.companyFile")}
                </Button>
              )}
            </div>
            {viewFile && open.file && <AttachedFileViewer file={open.file} onClose={() => setViewFile(false)} />}
          </div>
        )}
      </Dialog>
      <Dialog
        open={showEstimate && !!estimate}
        onClose={() => setShowEstimate(false)}
        title={<span className="font-display text-lg font-bold">{t("wallet.estimateTitle")}</span>}
      >
        {estimate && (
          <div className="space-y-3">
            <p className="rounded-sm border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {t("wallet.estimateHint")}
            </p>
            <PayslipCard slip={estimate} {...ctx(estimate)} maskBank />
          </div>
        )}
      </Dialog>
    </div>
  );
}
