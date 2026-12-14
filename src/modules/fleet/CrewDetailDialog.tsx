"use client";

import { BellRing, FileX, UserPlus } from "lucide-react";
import type { ReactNode } from "react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Dialog } from "@/components/ui/dialog";
import { useI18n } from "@/core/i18n/I18nProvider";
import { crewAlerts, daysOnboard } from "@/domain/rules/crew";
import type { Assignment } from "@/domain/types";
import { formatDate, formatDateTime } from "@/lib/utils";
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

export function CrewDetailDialog({ assignment, data, onClose }: { assignment: Assignment | null; data: FleetData; onClose: () => void }) {
  const { t, locale } = useI18n();
  if (!assignment) return null;

  const crew = data.crew.find((c) => c.id === assignment.crewId);
  const rank = data.ranks.find((r) => r.id === assignment.rankId);
  const alerts = crewAlerts(assignment.crewId, assignment, data);
  const reliefCrew = alerts.relief ? data.crew.find((c) => c.id === alerts.relief?.crewId) : undefined;
  const reliefRank = alerts.relief ? data.ranks.find((r) => r.id === alerts.relief?.rankId) : undefined;
  const docs = data.documents.filter((d) => d.crewId === assignment.crewId);
  const noAlerts = alerts.openRequests.length === 0 && alerts.expiredDocs.length === 0 && !alerts.relief;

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
          <dt className="text-xs text-muted-foreground">{t("fleet.colContractEnd")}</dt>
          <dd>{formatDate(assignment.plannedSignOffDate, locale)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">&nbsp;</dt>
          <dd>
            <ExpiryChip expiresAt={assignment.plannedSignOffDate} />
          </dd>
        </div>
      </dl>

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
                  <p className="font-medium">{t(`fleet.requestType.${r.type}`)}</p>
                  <p className="text-muted-foreground">{r.note}</p>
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
    </Dialog>
  );
}
