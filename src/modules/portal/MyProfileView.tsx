"use client";

import Link from "next/link";
import { KeyRound } from "lucide-react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import { formatDate } from "@/lib/utils";
import { ProfileCard } from "./ProfileCard";

function maskIban(iban?: string) {
  if (!iban) return "—";
  const s = iban.replace(/\s/g, "");
  return `${s.slice(0, 4)} •••• •••• ${s.slice(-4)}`;
}

/** Personelin kendi profili (salt okunur). Bilgi değişikliği için ofise mesaj atılır. */
export function MyProfileView() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const crewId = user?.crewMemberId ?? "";
  const { data } = useRepoQuery(
    async (r) => {
      const [member, ranks, assignments, contracts] = await Promise.all([
        r.crew.getById(crewId),
        r.reference.listRanks(),
        r.assignments.list({ crewId }),
        r.contracts.list({ crewId }),
      ]);
      return { member, ranks, assignments, contracts };
    },
    [crewId],
  );
  if (!data?.member || !user) return <Loading />;
  const m = data.member;
  const assignment = data.assignments.find((a) => a.status === "onboard");
  const contract = data.contracts.find((k) => k.status === "active");
  const row = (label: string, value: string | undefined | null) => (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value || "—"}</span>
    </div>
  );

  return (
    <>
      <PageHeader title={t("nav.profile")} subtitle={t("myProfile.subtitle")} />
      <div className="space-y-4">
        <ProfileCard member={m} rank={data.ranks.find((r) => r.id === m.rankId)} contract={assignment ? contract : undefined} assignment={assignment} />
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t("myProfile.personal")}</CardTitle>
            </CardHeader>
            <CardContent className="divide-y">
              {row(t("myProfile.crewNo"), m.crewNo)}
              {row(t("myProfile.birthDate"), formatDate(m.birthDate, locale))}
              {row(t("myProfile.nationality"), m.nationality)}
              {row(t("myProfile.phone"), m.phone)}
              {row(t("myProfile.email"), m.email)}
              {row(t("myProfile.address"), m.address ? `${m.address.line}, ${m.address.district} / ${m.address.city}` : m.city)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t("myProfile.kinAndBank")}</CardTitle>
            </CardHeader>
            <CardContent className="divide-y">
              {row(t("myProfile.nextOfKin"), `${m.nextOfKin.name} (${t(`myProfile.relation.${m.nextOfKin.relation}`)})`)}
              {row(t("myProfile.kinPhone"), m.nextOfKin.phone)}
              {row(t("myProfile.bank"), m.bank?.bankName)}
              {row("IBAN", maskIban(m.bank?.iban))}
              {row(t("myProfile.allotment"), m.allotment ? `${m.allotment.recipientName} · %${m.allotment.percent}` : undefined)}
            </CardContent>
          </Card>
        </div>
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm text-muted-foreground">{t("myProfile.changeInfo")}</p>
          <div className="flex gap-2">
            <Link href="/portal/messages" className="inline-flex h-9 items-center rounded-md border px-3 text-sm hover:bg-muted">
              {t("myProfile.writeOffice")}
            </Link>
            <Link href="/change-password" className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm text-primary-foreground">
              <KeyRound className="h-4 w-4" />
              {t("myProfile.changePassword")}
            </Link>
          </div>
        </Card>
      </div>
    </>
  );
}
