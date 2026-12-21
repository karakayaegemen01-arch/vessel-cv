"use client";

import { Loader2, Paperclip, ScanText } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { Assignment, AttachedFile, CrewMember, FlightTicket, Rank, Vessel } from "@/domain/types";
import { formatDate } from "@/lib/utils";
import { readAttachedFile } from "@/modules/files/fileUtils";
import { addTicket } from "./service";
import { fileProblem } from "@/lib/ai/limits";
import { readTicket } from "./readTicket";

export function TicketForm({
  crew,
  ranks,
  vessels,
  assignments,
  onCancel,
  onDone,
}: {
  crew: CrewMember[];
  ranks: Rank[];
  vessels: Vessel[];
  assignments: Assignment[];
  onCancel: () => void;
  onDone: () => void;
}) {
  const { t, locale } = useI18n();
  // Bilet: katılacak (planlı) veya gemiden ayrılacak (gemide) personel için
  const options = useMemo(
    () =>
      assignments
        // Sadece katılışı planlanan (planlı görev) ve ayrılışı planlanan (ayrılış planlanmış ya da yerine personel atanmış) personel
        .filter(
          (a) =>
            a.status === "planned" ||
            (a.status === "onboard" && (!!a.signOffReason || assignments.some((p) => p.status === "planned" && p.relievesAssignmentId === a.id))),
        )
        .map((a) => ({ a, c: crew.find((c) => c.id === a.crewId) }))
        .filter((x) => x.c)
        .sort((x, y) => Number(y.a.status === "planned") - Number(x.a.status === "planned")),
    [assignments, crew],
  );
  const [assignmentId, setAssignmentId] = useState(options[0]?.a.id ?? "");
  const a = assignments.find((x) => x.id === assignmentId);
  const [direction, setDirection] = useState<FlightTicket["direction"]>(a?.status === "onboard" ? "leaving" : "joining");
  const [f, setF] = useState({
    pnr: "",
    airline: "Turkish Airlines",
    flightNo: "TK",
    fromAirport: "IST",
    toAirport: "",
    depDate: "",
    depTime: "",
    arrDate: "",
    arrTime: "",
    price: 0,
    currency: "EUR" as NonNullable<FlightTicket["currency"]>,
  });
  const [file, setFile] = useState<AttachedFile | undefined>();
  const [busy, setBusy] = useState(false);
  const [scan, setScan] = useState<{ state: "idle" | "reading" | "ok" | "partial" | "fail" | "too_large" | "unsupported"; n?: number; ai?: boolean }>({
    state: "idle",
  });

  async function onTicketFile(x: File) {
    const problem = fileProblem(x);
    if (problem) return setScan({ state: problem });
    setFile(await readAttachedFile(x));
    setScan({ state: "reading" });
    try {
      const r = await readTicket(
        x,
        options.map(({ c }) => ({ id: c!.id, first: c!.firstName, last: c!.lastName })),
      );
      if (!r) return setScan({ state: "fail" });
      if (r.crewId) {
        const match = options.find((o) => o.c!.id === r.crewId);
        if (match) {
          setAssignmentId(match.a.id);
          setDirection(match.a.status === "onboard" ? "leaving" : "joining");
        }
      }
      setF((prev) => ({
        ...prev,
        pnr: r.pnr ?? prev.pnr,
        airline: r.airline ?? prev.airline,
        flightNo: r.flightNo ?? prev.flightNo,
        fromAirport: r.fromAirport ?? prev.fromAirport,
        toAirport: r.toAirport ?? prev.toAirport,
        depDate: r.departure?.slice(0, 10) ?? prev.depDate,
        depTime: r.departure?.slice(11, 16) ?? prev.depTime,
        arrDate: r.arrival?.slice(0, 10) ?? prev.arrDate,
        arrTime: r.arrival?.slice(11, 16) ?? prev.arrTime,
        price: r.price ?? prev.price,
        currency: r.currency ?? prev.currency,
      }));
      setScan({ state: r.found === 0 ? "fail" : r.found >= 6 ? "ok" : "partial", n: r.found, ai: r.source === "ai" });
    } catch {
      setScan({ state: "fail" });
    }
  }

  const arrivalError = !!(f.depDate && f.depTime && f.arrDate && f.arrTime) && `${f.arrDate}T${f.arrTime}` < `${f.depDate}T${f.depTime}`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!a || arrivalError) return;
    setBusy(true);
    await addTicket({
      crewId: a.crewId,
      assignmentId: a.id,
      direction,
      pnr: f.pnr.toUpperCase(),
      airline: f.airline,
      flightNo: f.flightNo.toUpperCase(),
      fromAirport: f.fromAirport.toUpperCase(),
      toAirport: f.toAirport.toUpperCase(),
      departureAt: new Date(`${f.depDate}T${f.depTime}`).toISOString(),
      arrivalAt: new Date(`${f.arrDate}T${f.arrTime}`).toISOString(),
      price: f.price || undefined,
      currency: f.currency,
      file,
    });
    setBusy(false);
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2 space-y-1.5">
          <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 px-4 py-3 text-sm hover:bg-primary/10">
            {scan.state === "reading" ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : <ScanText className="h-5 w-5 text-primary" />}
            <span className="min-w-0">
              <span className="block font-medium">{file ? file.name : t("travel.scanTitle")}</span>
              <span className="block text-xs text-muted-foreground">{t("travel.scanHint")}</span>
            </span>
            <Paperclip className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              type="file"
              accept="application/pdf,image/*"
              className="hidden"
              data-testid="ticket-file"
              onChange={async (e) => {
                const x = e.target.files?.[0];
                if (x) await onTicketFile(x);
              }}
            />
          </label>
          {scan.state !== "idle" && scan.state !== "reading" && (
            <p className={scan.state === "ok" ? "text-xs text-emerald-600 dark:text-emerald-400" : "text-xs text-amber-600 dark:text-amber-400"}>
              {scan.state === "ok"
                ? t("travel.scanOk", { n: scan.n ?? 0 })
                : scan.state === "partial"
                  ? t("travel.scanPartial", { n: scan.n ?? 0 })
                  : scan.state === "too_large" || scan.state === "unsupported"
                    ? t(`autoRead.problem.${scan.state}`)
                    : t("travel.scanFail")}
              {scan.ai && ` · ${t("autoRead.source.ai")}`}
            </p>
          )}
        </div>
        {options.length === 0 && <p className="text-sm text-amber-700 sm:col-span-2 dark:text-amber-300">{t("travel.noTicketCandidates")}</p>}
        <Field label={t("contracts.crew")} className="sm:col-span-2">
          <Select
            value={assignmentId}
            onChange={(e) => {
              setAssignmentId(e.target.value);
              const next = assignments.find((x) => x.id === e.target.value);
              setDirection(next?.status === "onboard" ? "leaving" : "joining");
            }}
          >
            {options.map(({ a: x, c }) => (
              <option key={x.id} value={x.id}>
                {ranks.find((r) => r.id === x.rankId)?.code} · {c!.firstName} {c!.lastName} · {vessels.find((v) => v.id === x.vesselId)?.name} ·{" "}
                {x.status === "planned"
                  ? `${t("travel.joins")} ${formatDate(x.signOnDate, locale)}`
                  : `${t("travel.leaves")} ${formatDate(x.plannedSignOffDate, locale)}`}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("travel.direction")}>
          <Select value={direction} onChange={(e) => setDirection(e.target.value as FlightTicket["direction"])}>
            <option value="joining">{t("travel.joining")}</option>
            <option value="leaving">{t("travel.leaving")}</option>
          </Select>
        </Field>
        <Field label="PNR">
          <Input className="font-mono uppercase" maxLength={8} value={f.pnr} onChange={(e) => setF({ ...f, pnr: e.target.value })} required />
        </Field>
        <Field label={t("travel.airline")}>
          <Input value={f.airline} onChange={(e) => setF({ ...f, airline: e.target.value })} required />
        </Field>
        <Field label={t("travel.flightNo")}>
          <Input className="uppercase" value={f.flightNo} onChange={(e) => setF({ ...f, flightNo: e.target.value })} required />
        </Field>
        <Field label={t("travel.from")}>
          <Input
            className="uppercase"
            maxLength={3}
            placeholder="IST"
            value={f.fromAirport}
            onChange={(e) => setF({ ...f, fromAirport: e.target.value })}
            required
          />
        </Field>
        <Field label={t("travel.to")}>
          <Input
            className="uppercase"
            maxLength={3}
            placeholder="AMS"
            value={f.toAirport}
            onChange={(e) => setF({ ...f, toAirport: e.target.value })}
            required
          />
        </Field>
        <Field label={t("travel.departure")}>
          <div className="grid grid-cols-[1fr,110px] gap-2">
            <Input type="date" aria-label={t("travel.departure")} value={f.depDate} onChange={(e) => setF({ ...f, depDate: e.target.value })} required />
            <Input type="time" aria-label={t("travel.departureTime")} value={f.depTime} onChange={(e) => setF({ ...f, depTime: e.target.value })} required />
          </div>
        </Field>
        <Field label={t("travel.arrival")} error={arrivalError ? t("travel.arrivalBeforeDeparture") : undefined}>
          <div className="grid grid-cols-[1fr,110px] gap-2">
            <Input type="date" aria-label={t("travel.arrival")} value={f.arrDate} onChange={(e) => setF({ ...f, arrDate: e.target.value })} required />
            <Input type="time" aria-label={t("travel.arrivalTime")} value={f.arrTime} onChange={(e) => setF({ ...f, arrTime: e.target.value })} required />
          </div>
        </Field>
        <div className="grid grid-cols-[1fr,90px] gap-2">
          <Field label={t("travel.price")}>
            <Input type="number" min={0} step="any" value={f.price} onChange={(e) => setF({ ...f, price: Number(e.target.value) })} />
          </Field>
          <Field label={t("profile.currency")}>
            <Select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value as typeof f.currency })}>
              <option>EUR</option>
              <option>USD</option>
              <option>TRY</option>
            </Select>
          </Field>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{t("travel.notifyHint")}</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={busy || !a}>
          {t("travel.saveTicket")}
        </Button>
      </div>
    </form>
  );
}
