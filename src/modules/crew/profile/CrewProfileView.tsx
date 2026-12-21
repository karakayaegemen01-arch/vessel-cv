"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { NoAccess } from "@/components/shared/NoAccess";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/core/auth/session";
import { useI18n } from "@/core/i18n/I18nProvider";
import { can } from "@/core/rbac/permissions";
import { crewSailedOn, displayStatus } from "@/domain/rules/crew";
import { cn } from "@/lib/utils";
import { AddressTab, BankTab, ContractsTab, DocumentsTab, PersonalTab, SeaServiceTab } from "./tabs";
import { useCrewProfile } from "./useCrewProfile";
import { AppraisalsTab } from "@/modules/appraisals/AppraisalsTab";

type TabKey = "personal" | "address" | "bank" | "seaService" | "documents" | "contracts" | "appraisals";

export function CrewProfileView({ crewId }: { crewId: string }) {
  const { t, locale } = useI18n();
  const { role, user } = useSession();
  const { data } = useCrewProfile(crewId);
  const [tab, setTab] = useState<TabKey>("personal");

  if (!data) return <Loading />;
  const m = data.member;
  if (!m) return <p className="text-sm text-muted-foreground">{t("common.noItems")}</p>;
  if (role === "vessel" && !crewSailedOn(user?.vesselId ?? "", data.allAssignments).has(m.id)) return <NoAccess />;

  const canEdit = can(role, "contracts.manage");
  const showBank = can(role, "contracts.manage");
  const showWage = can(role, "crew.sensitive");
  const rank = data.ranks.find((r) => r.id === m.rankId);
  const tabs: TabKey[] = ["personal", "address", ...(showBank ? (["bank"] as const) : []), "seaService", "documents", "contracts", "appraisals"];

  return (
    <>
      <Link href="/office/crew" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        {t("nav.crew")}
      </Link>

      <div className="mb-5 flex flex-wrap items-center gap-4">
        {m.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={m.photoUrl} alt="" className="h-16 w-16 rounded-sm border object-cover" />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-sm bg-primary/10 text-xl font-semibold text-primary">
            {m.firstName[0]}
            {m.lastName[0]}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold">
            {m.firstName} {m.lastName}
            <StatusBadge status={displayStatus(m, data.allAssignments)} />
            {m.isRegular && <Badge tone="green">{t("crew.regularBadge")}</Badge>}
          </h1>
          <p className="text-sm text-muted-foreground">
            {rank?.code} · {rank?.name[locale]} · <span className="font-mono">{m.crewNo}</span>
          </p>
        </div>
      </div>

      <div className="mb-4 flex gap-1 overflow-x-auto border-b">
        {tabs.map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm",
              tab === k ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`profile.tabs.${k}`)}
          </button>
        ))}
      </div>

      {tab === "personal" && <PersonalTab key={m.id} data={data} canEdit={canEdit} />}
      {tab === "address" && <AddressTab data={data} canEdit={canEdit} />}
      {tab === "bank" && showBank && <BankTab data={data} canEdit={canEdit} />}
      {tab === "seaService" && <SeaServiceTab data={data} canEdit={canEdit} />}
      {tab === "documents" && <DocumentsTab data={data} />}
      {tab === "contracts" && <ContractsTab data={data} showWage={showWage} />}
      {tab === "appraisals" && <AppraisalsTab member={m} ranks={data.ranks} vessels={data.vessels} />}
    </>
  );
}
