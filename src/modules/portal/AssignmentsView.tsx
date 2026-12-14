"use client";

import { Anchor, CalendarClock, Mail, MapPin, Phone, Plane, Ship, UserCog } from "lucide-react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { Assignment, Contact } from "@/domain/types";
import { daysUntil, formatDate, formatDateTime, todayIso } from "@/lib/utils";

function daysBetween(from: string, to: string) {
  return Math.max(0, Math.round((new Date(to + "T12:00:00").getTime() - new Date(from + "T12:00:00").getTime()) / 86_400_000));
}

/** Görevlerim: aktif / planlanan görev, kontrat geri sayımı, acente ve superintendent kartları, deniz hizmeti özeti */
export function AssignmentsView() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const crewId = user?.crewMemberId ?? "";

  const { data } = useRepoQuery(
    async (r) => {
      const [assignments, contracts, vessels, ranks, contacts, tickets, seaService] = await Promise.all([
        r.assignments.list({ crewId }),
        r.contracts.list({ crewId }),
        r.vessels.list({ includeArchived: true }),
        r.reference.listRanks(),
        r.reference.listContacts(),
        r.travel.listTickets({ crewId }),
        r.crew.listSeaService(crewId),
      ]);
      return { assignments, contracts, vessels, ranks, contacts, tickets, seaService };
    },
    [crewId],
  );
  if (!data) return <Loading />;

  const today = todayIso();
  const current = data.assignments.find((a) => a.status === "onboard") ?? data.assignments.find((a) => a.status === "planned");
  const upcoming = data.assignments.filter((a) => a.status === "planned" && a.id !== current?.id);
  const vesselOf = (id: string) => data.vessels.find((v) => v.id === id);
  const rankOf = (id: string) => data.ranks.find((r) => r.id === id);

  // Deniz hizmeti: bizdeki görevler + önceki şirketler
  const ours = data.assignments
    .filter((a) => (a.status === "completed" || a.status === "onboard") && a.signOnDate)
    .map((a) => ({
      id: a.id,
      company: t("assign.ourCompany"),
      vessel: vesselOf(a.vesselId)?.name ?? "",
      rankId: a.rankId,
      from: a.signOnDate!,
      to: a.status === "onboard" ? today : (a.actualSignOffDate ?? a.plannedSignOffDate ?? today),
      ours: true,
    }));
  const previous = data.seaService.map((s) => ({
    id: s.id,
    company: s.company,
    vessel: s.vesselName,
    rankId: s.rankId,
    from: s.signOn,
    to: s.signOff,
    ours: false,
  }));
  const service = [...ours, ...previous].sort((a, b) => b.from.localeCompare(a.from));
  const totalDays = service.reduce((n, s) => n + daysBetween(s.from, s.to), 0);
  const ourDays = ours.reduce((n, s) => n + daysBetween(s.from, s.to), 0);
  const byRank = Object.entries(
    service.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.rankId]: (acc[s.rankId] ?? 0) + daysBetween(s.from, s.to) }), {}),
  ).sort((a, b) => b[1] - a[1]);
  const maxRank = Math.max(1, ...byRank.map(([, d]) => d));

  const yearsMonths = (days: number) => t("assign.yearsMonths", { y: Math.floor(days / 365), m: Math.floor((days % 365) / 30) });

  return (
    <>
      <PageHeader title={t("nav.assignments")} subtitle={t("assign.subtitle")} />
      <div className="grid gap-4 lg:grid-cols-2">
        {current ? (
          <CurrentAssignment
            a={current}
            vessel={vesselOf(current.vesselId)}
            rankLabel={`${rankOf(current.rankId)?.code ?? ""} · ${rankOf(current.rankId)?.name[locale] ?? ""}`}
            contractEnd={data.contracts.find((k) => k.id === current.contractId)?.endDate ?? current.plannedSignOffDate}
          />
        ) : (
          <Card className="p-6 text-sm text-muted-foreground">{t("assign.none")}</Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>
              <UserCog className="h-4 w-4 text-primary" />
              {t("assign.contacts")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {current ? (
              <>
                {(() => {
                  const v = vesselOf(current.vesselId);
                  const supt = data.contacts.find((c) => c.id === v?.superintendentId) ?? data.contacts.find((c) => c.type === "superintendent");
                  const agents = data.contacts.filter((c) => c.type === "agent" && (c.port === current.signOnPort || c.port === current.signOffPort));
                  return (
                    <>
                      {supt && <ContactCard c={supt} label={t("assign.superintendent")} />}
                      {agents.map((c) => (
                        <ContactCard key={c.id} c={c} label={`${t("assign.agent")} · ${c.port}`} />
                      ))}
                      {agents.length === 0 && <p className="text-xs text-muted-foreground">{t("assign.noAgent")}</p>}
                    </>
                  );
                })()}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t("assign.none")}</p>
            )}
          </CardContent>
        </Card>

        {(upcoming.length > 0 || data.tickets.some((tk) => daysUntil(tk.departureAt.slice(0, 10)) >= 0)) && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>
                <Plane className="h-4 w-4 text-primary" />
                {t("assign.upcoming")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {upcoming.map((a) => (
                <p key={a.id}>
                  <Badge tone="blue">{t("assign.planned")}</Badge> {vesselOf(a.vesselId)?.name} · {rankOf(a.rankId)?.code} · {formatDate(a.signOnDate, locale)}{" "}
                  {a.signOnPort && `· ${a.signOnPort}`}
                </p>
              ))}
              {data.tickets
                .filter((tk) => daysUntil(tk.departureAt.slice(0, 10)) >= 0)
                .sort((a, b) => a.departureAt.localeCompare(b.departureAt))
                .map((tk) => (
                  <p key={tk.id} className="flex flex-wrap items-center gap-2">
                    <Badge tone={tk.direction === "joining" ? "green" : "yellow"}>{t(`assign.dir.${tk.direction}`)}</Badge>
                    <span className="font-medium">
                      {tk.fromAirport} → {tk.toAirport}
                    </span>
                    <span className="text-muted-foreground">
                      {tk.airline} {tk.flightNo} · {formatDateTime(tk.departureAt, locale)} · PNR {tk.pnr}
                    </span>
                  </p>
                ))}
            </CardContent>
          </Card>
        )}

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>
              <Anchor className="h-4 w-4 text-primary" />
              {t("assign.seaService")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Stat label={t("assign.totalSea")} value={yearsMonths(totalDays)} sub={t("assign.days", { n: totalDays })} />
              <Stat label={t("assign.withUs")} value={yearsMonths(ourDays)} sub={t("assign.days", { n: ourDays })} />
              <Stat
                label={t("assign.contractsCount")}
                value={String(service.length)}
                sub={t("assign.vesselsCount", { n: new Set(service.map((s) => s.vessel)).size })}
              />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("assign.byRank")}</p>
              {byRank.map(([rankId, days]) => (
                <div key={rankId} className="flex items-center gap-2 text-sm">
                  <span className="w-14 shrink-0 font-medium">{rankOf(rankId)?.code}</span>
                  <div className="h-2.5 flex-1 rounded-full bg-muted">
                    <div className="h-2.5 rounded-full bg-primary" style={{ width: `${(days / maxRank) * 100}%` }} />
                  </div>
                  <span className="w-28 shrink-0 text-right text-xs text-muted-foreground">{yearsMonths(days)}</span>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-2 pr-3 font-medium">{t("assign.company")}</th>
                    <th className="py-2 pr-3 font-medium">{t("assign.vessel")}</th>
                    <th className="py-2 pr-3 font-medium">{t("assign.rank")}</th>
                    <th className="py-2 pr-3 font-medium">{t("assign.period")}</th>
                    <th className="py-2 text-right font-medium">{t("assign.duration")}</th>
                  </tr>
                </thead>
                <tbody>
                  {service.map((s) => (
                    <tr key={s.id} className="border-b last:border-0">
                      <td className="py-2 pr-3">{s.ours ? <Badge tone="blue">{s.company}</Badge> : s.company}</td>
                      <td className="py-2 pr-3">{s.vessel}</td>
                      <td className="py-2 pr-3">{rankOf(s.rankId)?.code}</td>
                      <td className="whitespace-nowrap py-2 pr-3 text-muted-foreground">
                        {formatDate(s.from, locale)} – {formatDate(s.to, locale)}
                      </td>
                      <td className="py-2 text-right">{t("assign.days", { n: daysBetween(s.from, s.to) })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
      <p className="text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

function ContactCard({ c, label }: { c: Contact; label: string }) {
  return (
    <div className="rounded-lg border p-3 text-sm">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium">{c.name}</p>
      <p className="text-xs text-muted-foreground">{c.company}</p>
      <div className="mt-2 flex flex-wrap gap-3 text-xs">
        <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 text-primary hover:underline">
          <Phone className="h-3.5 w-3.5" />
          {c.phone}
        </a>
        <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 text-primary hover:underline">
          <Mail className="h-3.5 w-3.5" />
          {c.email}
        </a>
      </div>
    </div>
  );
}

function CurrentAssignment({
  a,
  vessel,
  rankLabel,
  contractEnd,
}: {
  a: Assignment;
  vessel?: { name: string; imageUrl: string; imoNo: string; flag: string };
  rankLabel: string;
  contractEnd: string | null;
}) {
  const { t, locale } = useI18n();
  const onboard = a.status === "onboard";
  const left = contractEnd ? daysUntil(contractEnd) : null;
  const toJoin = a.signOnDate ? daysUntil(a.signOnDate) : null;
  return (
    <Card className="overflow-hidden">
      <div className="relative h-32 bg-slate-800">
        {vessel?.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={vessel.imageUrl} alt={vessel.name} className="h-full w-full object-cover opacity-80" />
        )}
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/70 to-transparent p-4 text-white">
          <p className="flex items-center gap-2 text-lg font-semibold">
            <Ship className="h-4 w-4" />
            {vessel?.name}
          </p>
          <p className="text-xs text-white/80">
            IMO {vessel?.imoNo} · {vessel?.flag}
          </p>
        </div>
      </div>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium">{rankLabel}</span>
          <Badge tone={onboard ? "green" : "blue"}>{onboard ? t("assign.onboard") : t("assign.planned")}</Badge>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">{t("assign.signOn")}</p>
            <p>{formatDate(a.signOnDate, locale)}</p>
            {a.signOnPort && (
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="h-3 w-3" />
                {a.signOnPort}
              </p>
            )}
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("assign.signOff")}</p>
            <p>{formatDate(a.plannedSignOffDate, locale)}</p>
            {a.signOffPort && (
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="h-3 w-3" />
                {a.signOffPort}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-muted/60 p-3 text-sm">
          <CalendarClock className="h-4 w-4 text-primary" />
          {onboard ? left !== null && t("assign.contractLeft", { n: Math.max(0, left) }) : toJoin !== null && t("assign.joinIn", { n: Math.max(0, toJoin) })}
        </div>
      </CardContent>
    </Card>
  );
}
