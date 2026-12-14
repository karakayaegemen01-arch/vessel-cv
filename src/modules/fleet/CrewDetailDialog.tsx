"use client";

import { BellRing, CheckCircle2, FileX, LogOut, Phone, Send, UserPlus, Wallet } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import { can } from "@/core/rbac/permissions";
import { crewAlerts, daysOnboard } from "@/domain/rules/crew";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { MasterRequestForm } from "@/modules/crew-change/MasterRequestForm";
import { SignOffForm } from "@/modules/crew-change/SignOffForm";
import type { FleetData } from "./useFleetData";

function Section({ icon, title, tone, children }: { icon: ReactNode; title: string; tone: string; children: ReactNode }) {
  return (
    <section className={`rounded-lg border p-4 ${tone}`}>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

export function CrewDetailDialog({ assignmentId, data, onClose }: { assignmentId: string | null; data: FleetData; onClose: () => void }) {
  const { t, locale } = useI18n();
  const { role } = useSession();
  const [mode, setMode] = useState<"view" | "signoff" | "request">("view");
  const [done, setDone] = useState("");

  useEffect(() => {
    setMode("view");
    setDone("");
  }, [assignmentId]);

  const assignment = data.assignments.find((a) => a.id === assignmentId);
  if (!assignmentId || !assignment) return null;

  const crew = data.crew.find((c) => c.id === assignment.crewId);
  const rank = data.ranks.find((r) => r.id === assignment.rankId);
  const contract = data.contracts.find((k) => k.id === assignment.contractId);
  const alerts = crewAlerts(assignment.crewId, assignment, data);
  const reliefCrew = alerts.relief ? data.crew.find((c) => c.id === alerts.relief?.crewId) : undefined;
  const reliefRank = alerts.relief ? data.ranks.find((r) => r.id === alerts.relief?.rankId) : undefined;
  const docs = data.documents.filter((d) => d.crewId === assignment.crewId);
  const noAlerts = alerts.openRequests.length === 0 && alerts.expiredDocs.length === 0 && !alerts.relief;
  const showWage = can(role, "crew.sensitive");
  const showContact = can(role, "crew.contact");
  const canPlan = can(role, "crewchange.plan");
  const canRequest = can(role, "crewchange.request");
  const hasOpenMasterRequest = alerts.openRequests.some((r) => r.type === "master_change");

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        <div>
          <p className="font-semibold">
            {crew?.firstName} {crew?.lastName}
          </p>
          <p className="text-xs text-muted-foreground">
            {rank?.code} · {rank?.name[locale]} · {crew?.crewNo}
          </p>
        </div>
      }
    >
      {mode === "request" ? (
        <>
          <h3 className="mb-4 flex items-center gap-2 font-semibold">
            <Send className="h-4 w-4" />
            {t("masterRequest.title")}
          </h3>
          <MasterRequestForm
            assignment={assignment}
            onCancel={() => setMode("view")}
            onDone={() => {
              setDone(t("masterRequest.done"));
              setMode("view");
            }}
          />
        </>
      ) : mode === "signoff" ? (
        <>
          <h3 className="mb-4 flex items-center gap-2 font-semibold">
            <LogOut className="h-4 w-4" />
            {t("signOff.title")}
          </h3>
          <SignOffForm
            assignment={assignment}
            assignments={data.assignments}
            crew={data.crew}
            ranks={data.ranks}
            onCancel={() => setMode("view")}
            onDone={(summary) => {
              setDone(summary);
              setMode("view");
            }}
          />
        </>
      ) : (
        <>
          {done && (
            <p className="mb-4 flex items-start gap-2 rounded-md bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              {done}
            </p>
          )}

          <dl className="mb-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-muted-foreground">{t("fleet.colSignOn")}</dt>
              <dd>{formatDate(assignment.signOnDate, locale)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("fleet.colDays")}</dt>
              <dd className="font-medium">{t("fleet.daysValue", { n: daysOnboard(assignment) })}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("fleet.plannedSignOff")}</dt>
              <dd>
                {formatDate(assignment.plannedSignOffDate, locale)}
                {assignment.signOffPort && <span className="block text-xs text-muted-foreground">{assignment.signOffPort}</span>}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">&nbsp;</dt>
              <dd>
                <ExpiryChip expiresAt={assignment.plannedSignOffDate} />
              </dd>
            </div>
          </dl>

          {assignment.signOffReason && (
            <p className="mb-4 rounded-md bg-muted/60 p-3 text-sm">
              <span className="font-medium">{t("signOff.reason")}:</span> {t(`signOff.reasons.${assignment.signOffReason}`)}
              {assignment.signOffNote && <span className="text-muted-foreground"> · {assignment.signOffNote}</span>}
            </p>
          )}

          {(showWage || showContact) && crew && (
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              {showWage && (
              <div className="rounded-lg border p-3">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Wallet className="h-3.5 w-3.5" />
                  {t("fleet.colWage")}
                </p>
                <p className="mt-1 font-semibold">{contract ? formatMoney(contract.basicWage, contract.currency, locale) : "—"}</p>
                <p className="text-xs text-muted-foreground">{t("fleet.perMonth")}</p>
              </div>
              )}
              {showContact && (
              <div className="rounded-lg border p-3">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Phone className="h-3.5 w-3.5" />
                  {t("fleet.ownPhone")}
                </p>
                <a href={`tel:${crew.phone.replace(/\s/g, "")}`} className="mt-1 block font-semibold hover:underline">
                  {crew.phone}
                </a>
              </div>
              )}
              {showContact && (
              <div className="rounded-lg border p-3">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Phone className="h-3.5 w-3.5" />
                  {t("fleet.kinPhone")}
                </p>
                <a href={`tel:${crew.nextOfKin.phone.replace(/\s/g, "")}`} className="mt-1 block font-semibold hover:underline">
                  {crew.nextOfKin.phone}
                </a>
                <p className="text-xs text-muted-foreground">
                  {crew.nextOfKin.name} · {t(`fleet.kin.${crew.nextOfKin.relation}`)}
                </p>
              </div>
              )}
            </div>
          )}

          {canRequest && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Button onClick={() => setMode("request")} disabled={hasOpenMasterRequest}>
                <Send className="h-4 w-4" />
                {t("masterRequest.button")}
              </Button>
              {hasOpenMasterRequest && <span className="text-xs text-muted-foreground">{t("masterRequest.alreadyOpen")}</span>}
            </div>
          )}

          {canPlan && (
            <div className="mb-4 flex flex-wrap gap-2">
              <Button onClick={() => setMode("signoff")}>
                <LogOut className="h-4 w-4" />
                {assignment.signOffReason ? t("signOff.editButton") : t("signOff.button")}
              </Button>
            </div>
          )}

          <div className="space-y-3">
            {noAlerts && <p className="text-sm text-muted-foreground">{t("fleet.detail.noAlerts")}</p>}

            {alerts.openRequests.length > 0 && (
              <Section
                icon={<BellRing className="h-4 w-4 text-amber-600" />}
                title={t("fleet.detail.openRequests")}
                tone="border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/20"
              >
                <ul className="space-y-2 text-sm">
                  {alerts.openRequests.map((r) => (
                    <li key={r.id}>
                      <p className="font-medium">
                        {t(`fleet.requestType.${r.type}`)}
                        {r.masterReason && <span className="font-normal text-muted-foreground"> · {t(`masterRequest.reasons.${r.masterReason}`)}</span>}
                      </p>
                      {r.note && <p className="text-muted-foreground">{r.note}</p>}
                      <p className="text-xs text-muted-foreground">
                        {t("fleet.detail.requestedDate")}: {formatDate(r.requestedDate, locale)} · {t("fleet.detail.createdAt")}:{" "}
                        {formatDateTime(r.createdAt, locale)}
                      </p>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {alerts.expiredDocs.length > 0 && (
              <Section
                icon={<FileX className="h-4 w-4 text-red-600" />}
                title={t("fleet.detail.expiredDocs")}
                tone="border-red-200 bg-red-50/60 dark:border-red-900 dark:bg-red-950/20"
              >
                <ul className="space-y-1.5 text-sm">
                  {alerts.expiredDocs.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-2">
                      <span>
                        {d.title} <span className="font-mono text-xs text-muted-foreground">({d.documentNo})</span>
                      </span>
                      <ExpiryChip expiresAt={d.expiresAt} />
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {alerts.relief && (
              <Section
                icon={<UserPlus className="h-4 w-4 text-emerald-600" />}
                title={t("fleet.detail.relief")}
                tone="border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/20"
              >
                <p className="text-sm font-medium">
                  {reliefCrew?.firstName} {reliefCrew?.lastName} · {reliefRank?.code}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("fleet.detail.reliefLine", { date: formatDate(alerts.relief.signOnDate, locale), port: alerts.relief.signOnPort ?? "—" })}
                </p>
              </Section>
            )}

            <section className="rounded-lg border p-4">
              <h3 className="mb-2 text-sm font-semibold">{t("fleet.detail.allDocs")}</h3>
              <ul className="divide-y text-sm">
                {docs.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <span className="block truncate">{d.title}</span>
                      <span className="font-mono text-xs text-muted-foreground">{d.documentNo}</span>
                    </span>
                    <ExpiryChip expiresAt={d.expiresAt} />
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </Dialog>
  );
}
