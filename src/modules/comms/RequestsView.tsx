"use client";

import Link from "next/link";
import { Check, Ship, X } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { CrewRequest, RequestType } from "@/domain/types";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import { RequestStatusBadge } from "./RequestStatusBadge";
import { respondRequest } from "./service";

/** Ofis: personel ve kaptan talepleri, onay / ret yanıtı */
export function RequestsView() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const [view, setView] = useState<"open" | "closed">("open");
  const [vesselFilter, setVesselFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<RequestType | "">("");
  const [answering, setAnswering] = useState<{ id: string; status: "approved" | "rejected" } | null>(null);
  const [note, setNote] = useState("");

  const { data } = useRepoQuery(async (r) => {
    const [requests, crew, assignments, vessels, ranks, users] = await Promise.all([
      r.requests.list(),
      r.crew.list(),
      r.assignments.list(),
      r.vessels.list(),
      r.reference.listRanks(),
      r.users.list(),
    ]);
    return { requests, crew, assignments, vessels, ranks, users };
  }, []);
  if (!data || !user) return <Loading />;

  const vesselOf = (crewId: string) =>
    data.assignments.find((a) => a.crewId === crewId && a.status === "onboard")?.vesselId ??
    data.assignments.find((a) => a.crewId === crewId && a.status === "planned")?.vesselId;
  const rows = data.requests
    .filter((r) => (view === "open" ? r.status === "open" : r.status !== "open"))
    .filter((r) => !vesselFilter || vesselOf(r.crewId) === vesselFilter)
    .filter((r) => !typeFilter || r.type === typeFilter);
  const count = (v: "open" | "closed") => data.requests.filter((r) => (v === "open" ? r.status === "open" : r.status !== "open")).length;

  async function send(r: CrewRequest) {
    if (!answering) return;
    await respondRequest(r, answering.status, note.trim(), user!);
    setAnswering(null);
    setNote("");
  }

  return (
    <>
      <PageHeader title={t("nav.requests")} subtitle={t("req.officeSubtitle")} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border bg-card p-1">
          {(["open", "closed"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setView(k)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium",
                view === k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {t(`req.tab.${k}`, { n: count(k) })}
            </button>
          ))}
        </div>
        <Select className="w-44" value={vesselFilter} onChange={(e) => setVesselFilter(e.target.value)}>
          <option value="">{t("contracts.allVessels")}</option>
          {data.vessels.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </Select>
        <Select className="w-52" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as RequestType | "")}>
          <option value="">{t("req.allTypes")}</option>
          {(["sign_off", "sign_on", "master_change", "other"] as const).map((x) => (
            <option key={x} value={x}>
              {t(`req.types.${x}`)}
            </option>
          ))}
        </Select>
      </div>

      <div className="space-y-3">
        {rows.map((r) => {
          const c = data.crew.find((x) => x.id === r.crewId);
          const vId = vesselOf(r.crewId);
          const by = r.requestedByUserId ? data.users.find((u) => u.id === r.requestedByUserId) : undefined;
          return (
            <Card key={r.id} className="p-4" data-request={r.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium">
                    {c ? `${c.firstName} ${c.lastName}` : "—"}{" "}
                    <span className="text-sm text-muted-foreground">
                      · {data.ranks.find((x) => x.id === c?.rankId)?.code} · {data.vessels.find((v) => v.id === vId)?.name ?? t("approvals.noVessel")}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <Badge tone={r.type === "master_change" ? "orange" : "blue"}>{t(`req.types.${r.type}`)}</Badge>{" "}
                    {r.type !== "other" &&
                      `${t(`req.dateLabel.${r.type === "master_change" ? "sign_off" : r.type}`)}: ${formatDate(r.requestedDate, locale)} · `}
                    {formatDateTime(r.createdAt, locale)}
                    {r.type === "master_change" && by && ` · ${by.fullName}`}
                  </p>
                </div>
                <RequestStatusBadge status={r.status} />
              </div>
              <p className="mt-2 text-sm">{r.note}</p>
              {r.responseNote && (
                <p className="mt-2 rounded-md bg-muted/60 p-2 text-sm">
                  <span className="font-medium">{t("req.officeReply")}:</span> {r.responseNote}
                  {r.respondedBy && <span className="text-xs text-muted-foreground"> · {r.respondedBy}</span>}
                </p>
              )}
              {r.status === "open" &&
                (answering?.id === r.id ? (
                  <div className="mt-3 space-y-2">
                    <Textarea
                      autoFocus
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={answering.status === "approved" ? t("req.approvePh") : t("req.rejectPh")}
                    />
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" onClick={() => setAnswering(null)}>
                        {t("common.cancel")}
                      </Button>
                      <Button disabled={!note.trim()} className={answering.status === "rejected" ? "bg-red-600 text-white" : ""} onClick={() => send(r)}>
                        {answering.status === "approved" ? t("req.confirmApprove") : t("req.confirmReject")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                    {vId && (r.type === "sign_off" || r.type === "master_change") && (
                      <Link href={`/office/fleet/${vId}`} className="mr-auto inline-flex items-center gap-1 text-xs text-primary hover:underline">
                        <Ship className="h-3.5 w-3.5" />
                        {t("req.planOnFleet")}
                      </Link>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setAnswering({ id: r.id, status: "rejected" });
                        setNote("");
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                      {t("req.reject")}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        setAnswering({ id: r.id, status: "approved" });
                        setNote("");
                      }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {t("req.approve")}
                    </Button>
                  </div>
                ))}
            </Card>
          );
        })}
        {rows.length === 0 && <p className="text-sm text-muted-foreground">{t("common.noItems")}</p>}
      </div>
    </>
  );
}
