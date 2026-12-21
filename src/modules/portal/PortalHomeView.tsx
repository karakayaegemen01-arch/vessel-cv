"use client";

import { SeaScene } from "@/components/brand/SeaScene";
import { FileWarning, Megaphone, Pin, Plane, Ship } from "lucide-react";
import { useEffect } from "react";
import { ExpiryChip } from "@/components/shared/ExpiryChip";
import { Loading } from "@/components/shared/Loading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import { isOnRadar } from "@/domain/rules/expiry";
import { isInAudience } from "@/modules/comms/audience";
import { markAnnouncementsRead } from "@/modules/comms/service";
import { ProfileCard } from "./ProfileCard";
import { daysUntil, formatDate, formatDateTime } from "@/lib/utils";

export function PortalHomeView() {
  const { user } = useSession();
  const { t, locale } = useI18n();
  const crewId = user?.crewMemberId ?? "";

  const { data } = useRepoQuery(
    async (r) => {
      const [member, contracts, assignments, vessels, ranks, documents, tickets, announcements] = await Promise.all([
        r.crew.getById(crewId),
        r.contracts.list({ crewId }),
        r.assignments.list({ crewId }),
        r.vessels.list(),
        r.reference.listRanks(),
        r.documents.list({ crewId }),
        r.travel.listTickets({ crewId }),
        r.announcements.list(),
      ]);
      return { member, contracts, assignments, vessels, ranks, documents, tickets, announcements };
    },
    [crewId],
  );

  // Hedef kitlesinde olunan duyurular; ekranda görülenler "okundu" sayılır (ofis takip raporu için)
  const visibleAnnouncements = data && user ? data.announcements.filter((a) => isInAudience(user, data.assignments, a.vesselIds)) : [];
  const unreadIds = user ? visibleAnnouncements.filter((a) => !a.reads?.[user.id]).map((a) => a.id) : [];
  const unreadKey = unreadIds.join(",");
  useEffect(() => {
    if (user && unreadKey) markAnnouncementsRead(unreadKey.split(","), user.id);
  }, [unreadKey, user]);

  if (!data) return <Loading />;

  const contract = data.contracts.find((k) => k.status === "active");
  const assignment = data.assignments.find((a) => a.status === "onboard");
  const vessel = data.vessels.find((v) => v.id === contract?.vesselId);
  const rank = data.ranks.find((r) => r.id === contract?.rankId);
  const memberRank = data.ranks.find((r) => r.id === (contract?.rankId ?? data.member?.rankId));
  const nextTicket = [...data.tickets]
    .filter((tk) => daysUntil(tk.departureAt.slice(0, 10)) >= 0)
    .sort((a, b) => a.departureAt.localeCompare(b.departureAt))[0];
  const alerts = data.documents.filter((d) => isOnRadar(d.expiresAt));

  let progress = 0;
  let remaining = 0;
  if (contract) {
    const total = daysUntil(contract.endDate) - daysUntil(contract.startDate);
    remaining = Math.max(0, daysUntil(contract.endDate));
    progress = total > 0 ? Math.min(100, Math.max(0, ((total - remaining) / total) * 100)) : 0;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("portal.greeting", { name: data.member?.firstName ?? "" })}</h1>

      {data.member && <ProfileCard member={data.member} rank={memberRank} contract={assignment ? contract : undefined} assignment={assignment} />}

      <Card className="overflow-hidden">
        <div className="relative overflow-hidden bg-ink p-4 text-white">
          <div className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-60">
            <SeaScene ship={false} />
            <div className="absolute inset-0 bg-gradient-to-r from-ink to-transparent" />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-primary" />
          <div className="relative">
            <p className="flex items-center gap-2 text-sm text-ink-muted">
              <Ship className="h-3.5 w-3.5" />
              {t("portal.activeContract")}
            </p>
            {contract ? (
              <>
                <p className="mt-2 font-display text-xl font-bold">{vessel?.name}</p>
                <p className="text-sm text-ink-muted">
                  {rank?.code} · {rank?.name[locale]}
                </p>
                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <p className="font-display text-5xl font-light leading-none tabular-nums">{remaining}</p>
                    <p className="text-xs text-ink-muted">{t("portal.remaining")}</p>
                  </div>
                  <div className="text-right text-xs text-ink-muted">
                    <p>
                      {t("portal.signOn")}: {formatDate(assignment?.signOnDate, locale)}
                    </p>
                    <p>
                      {t("portal.contractEnds")}: {formatDate(contract.endDate, locale)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 h-1.5 rounded-sm bg-white/20">
                  <div className="h-1.5 rounded-sm bg-primary" style={{ width: `${progress}%` }} />
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm">{t("portal.noContract")}</p>
            )}
          </div>
        </div>
      </Card>

      {nextTicket && (
        <Card>
          <CardHeader>
            <CardTitle>
              <Plane className="h-4 w-4 text-primary" />
              {t("portal.nextFlight")}
            </CardTitle>
            <Badge tone="blue">PNR {nextTicket.pnr}</Badge>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-4">
            <div>
              <p className="text-2xl font-semibold">{nextTicket.fromAirport}</p>
              <p className="text-xs text-muted-foreground">{formatDateTime(nextTicket.departureAt, locale)}</p>
            </div>
            <div className="flex-1 text-center text-xs text-muted-foreground">
              <p>
                {nextTicket.airline} · {nextTicket.flightNo}
              </p>
              <div className="my-1 border-t border-dashed" />
            </div>
            <div className="text-right">
              <p className="text-2xl font-semibold">{nextTicket.toAirport}</p>
              <p className="text-xs text-muted-foreground">{formatDateTime(nextTicket.arrivalAt, locale)}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            <FileWarning className="h-4 w-4 text-amber-500" />
            {t("portal.docAlerts")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {alerts.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("portal.docsOk")}</p>
          ) : (
            <ul className="space-y-2">
              {alerts.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate">{d.title}</span>
                  <ExpiryChip expiresAt={d.expiresAt} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <Megaphone className="h-4 w-4 text-primary" />
            {t("portal.announcements")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {visibleAnnouncements.length === 0 && <p className="text-sm text-muted-foreground">{t("common.noItems")}</p>}
          {visibleAnnouncements.map((a) => (
            <article key={a.id} className="border-b pb-3 last:border-0 last:pb-0">
              <div className="flex items-center gap-2">
                {a.pinned && <Pin className="h-3.5 w-3.5 text-primary" aria-label={t("portal.pinned")} />}
                <h3 className="text-sm font-semibold">{a.title[locale]}</h3>
                {unreadIds.includes(a.id) && <Badge tone="blue">{t("comms.new")}</Badge>}
              </div>
              <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{a.body[locale]}</p>
              <p className="mt-1 text-xs text-muted-foreground/80">{formatDateTime(a.publishedAt, locale)}</p>
            </article>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
