"use client";

import { ExternalLink, Phone, Wallet } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Dialog } from "@/components/ui/dialog";
import { useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import { can } from "@/core/rbac/permissions";
import { ageOf, daysOnboard, daysOnLeave, displayStatus, monthsAndDays, onboardAssignment, plannedAssignment } from "@/domain/rules/crew";
import type { Assignment, Contract, CrewDocument, CrewMember, Rank, Vessel } from "@/domain/types";
import { formatDate, formatMoney } from "@/lib/utils";
import { CrewDocumentsSection } from "@/modules/documents/CrewDocumentsSection";

export interface PoolData {
  crew: CrewMember[];
  ranks: Rank[];
  assignments: Assignment[];
  vessels: Vessel[];
  documents: CrewDocument[];
  contracts: Contract[];
}

/** Personel havuzunda çift tıklanınca açılan detay penceresi */
export function CrewProfileDialog({ crewId, data, onClose }: { crewId: string | null; data: PoolData; onClose: () => void }) {
  const { t, locale } = useI18n();
  const { role } = useSession();
  const crew = data.crew.find((c) => c.id === crewId);
  if (!crewId || !crew) return null;

  const rank = data.ranks.find((r) => r.id === crew.rankId);
  const status = displayStatus(crew, data.assignments);
  const onboard = onboardAssignment(crew.id, data.assignments);
  const planned = plannedAssignment(crew.id, data.assignments);
  const leave = daysOnLeave(crew.id, data.assignments);
  const vesselName = (id: string) => data.vessels.find((v) => v.id === id)?.name ?? "—";
  const service = monthsAndDays(crew.companyJoinDate);
  const lastContract = data.contracts
    .filter((k) => k.crewId === crew.id && k.status !== "draft")
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  const docs = data.documents.filter((d) => d.crewId === crew.id);
  const showWage = can(role, "crew.sensitive");
  const showContact = can(role, "crew.contact");

  const where = onboard
    ? t("poolDetail.onboardAt", { vessel: vesselName(onboard.vesselId), n: daysOnboard(onboard) })
    : planned
      ? t("crew.joining", { vessel: vesselName(planned.vesselId), date: formatDate(planned.signOnDate, locale) })
      : leave !== null
        ? t("crew.onLeaveDays", { n: leave })
        : t("crew.neverSailed");

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        <div className="flex items-center gap-3">
          {crew.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={crew.photoUrl} alt="" className="h-10 w-10 rounded-full border object-cover" />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
              {crew.firstName[0]}
              {crew.lastName[0]}
            </div>
          )}
          <div>
            <p className="font-semibold">
              {crew.firstName} {crew.lastName}
            </p>
            <p className="text-xs text-muted-foreground">
              {rank?.code} · {rank?.name[locale]} · {crew.crewNo}
            </p>
          </div>
        </div>
      }
    >
      <dl className="mb-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-muted-foreground">{t("poolDetail.status")}</dt>
          <dd className="mt-0.5">
            <StatusBadge status={status} />
          </dd>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <dt className="text-xs text-muted-foreground">{t("poolDetail.where")}</dt>
          <dd className="font-medium">{where}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{t("poolDetail.seniority")}</dt>
          <dd className="font-medium">{t("portal.seniorityValue", { m: service.months, d: service.days })}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{t("poolDetail.age")}</dt>
          <dd className="font-medium">{t("portal.ageValue", { n: ageOf(crew.birthDate) })}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{t("poolDetail.city")}</dt>
          <dd>{crew.city}</dd>
        </div>
      </dl>

      {(showWage || showContact) && (
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          {showWage && (
            <div className="rounded-lg border p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Wallet className="h-3.5 w-3.5" />
                {onboard ? t("fleet.colWage") : t("poolDetail.lastWage")}
              </p>
              <p className="mt-1 font-semibold">{lastContract ? formatMoney(lastContract.basicWage, lastContract.currency, locale) : "—"}</p>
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

      <CrewDocumentsSection docs={docs} crew={crew} />

      <div className="mt-4 flex justify-end">
        <Link
          href={`/office/crew/${crew.id}`}
          className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <ExternalLink className="h-4 w-4" />
          {t("profile.openFull")}
        </Link>
      </div>
    </Dialog>
  );
}
