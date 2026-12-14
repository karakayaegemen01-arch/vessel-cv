"use client";

import { Award, CalendarDays, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/core/i18n/I18nProvider";
import { accruedEarnings, ageOf, daysOnboardThisMonth, monthsAndDays } from "@/domain/rules/crew";
import type { Assignment, Contract, CrewMember, Rank } from "@/domain/types";
import { formatMoney } from "@/lib/utils";

interface Props {
  member: CrewMember;
  rank?: Rank;
  contract?: Contract;
  assignment?: Assignment;
}

export function ProfileCard({ member, rank, contract, assignment }: Props) {
  const { t, locale } = useI18n();
  const age = ageOf(member.birthDate);
  const service = monthsAndDays(member.companyJoinDate);
  const onboard = Boolean(assignment && contract);
  const days = assignment ? daysOnboardThisMonth(assignment) : 0;
  const monthName = new Date().toLocaleDateString(locale === "tr" ? "tr-TR" : "en-GB", { month: "long", year: "numeric" });
  const earned = contract ? accruedEarnings(contract.basicWage, days) : 0;
  const initials = `${member.firstName[0] ?? ""}${member.lastName[0] ?? ""}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("portal.profile")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-4">
          {member.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={member.photoUrl} alt={`${member.firstName} ${member.lastName}`} className="h-20 w-20 shrink-0 rounded-full border object-cover" />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary/10 text-2xl font-semibold text-primary">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-lg font-semibold leading-tight">
              {member.firstName} {member.lastName}
            </p>
            <p className="text-sm text-muted-foreground">
              {rank ? `${rank.code} · ${rank.name[locale]}` : "—"}
            </p>
            <p className="text-xs text-muted-foreground">{member.crewNo}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border p-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays className="h-3.5 w-3.5" />
              {t("portal.age")}
            </p>
            <p className="mt-1 font-semibold">{t("portal.ageValue", { n: age })}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Award className="h-3.5 w-3.5" />
              {t("portal.seniority")}
            </p>
            <p className="mt-1 font-semibold">{t("portal.seniorityValue", { m: service.months, d: service.days })}</p>
          </div>
        </div>

        {onboard && contract ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Wallet className="h-3.5 w-3.5" />
                {t("portal.currentWage")}
              </p>
              <p className="mt-1 text-lg font-semibold">{formatMoney(contract.basicWage, contract.currency, locale)}</p>
            </div>
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3">
              <p className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-300">
                <Wallet className="h-3.5 w-3.5" />
                {t("portal.earned", { month: monthName })}
              </p>
              <p className="mt-1 text-lg font-semibold text-emerald-700 dark:text-emerald-300">
                {formatMoney(earned, contract.currency, locale)}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("portal.earnedHint", {
                  days,
                  daily: formatMoney(Math.round(contract.basicWage / 30), contract.currency, locale),
                })}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("portal.onLeave")}</p>
        )}
      </CardContent>
    </Card>
  );
}
