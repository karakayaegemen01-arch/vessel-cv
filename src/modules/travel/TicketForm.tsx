"use client";

import { Paperclip } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { Assignment, AttachedFile, CrewMember, FlightTicket, Rank, Vessel } from "@/domain/types";
import { formatDate } from "@/lib/utils";
import { readAttachedFile } from "@/modules/files/fileUtils";
import { addTicket } from "./service";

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
        .filter((a) => a.status === "planned" || a.status === "onboard")
        .map((a) => ({ a, c: crew.find((c) => c.id === a.crewId) }))
        .filter((x) => x.c)
        .sort((x, y) => Number(y.a.status === "planned") - Number(x.a.status === "planned")),
    [assignments, crew],
  );
  const [assignmentId, setAssignmentId] = useState(options[0]?.a.id ?? "");
  const a = assignments.find((x) => x.id === assignmentId);
  const [direction, setDirection] = useState<FlightTicket["direction"]>(a?.status === "onboard" ? "leaving" : "joining");
  const [f, setF] = useState({ pnr: "", airline: "Turkish Airlines", flightNo: "TK", fromAirport: "IST", toAirport: "", dep: "", arr: "", price: 0, currency: "EUR" as NonNullable<FlightTicket["currency"]> });
  const [file, setFile] = useState<AttachedFile | undefined>();
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!a) return;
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
      departureAt: new Date(f.dep).toISOString(),
      arrivalAt: new Date(f.arr).toISOString(),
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
          <Input className="uppercase" maxLength={3} placeholder="IST" value={f.fromAirport} onChange={(e) => setF({ ...f, fromAirport: e.target.value })} required />
        </Field>
        <Field label={t("travel.to")}>
          <Input className="uppercase" maxLength={3} placeholder="AMS" value={f.toAirport} onChange={(e) => setF({ ...f, toAirport: e.target.value })} required />
        </Field>
        <Field label={t("travel.departure")}>
          <Input type="datetime-local" value={f.dep} onChange={(e) => setF({ ...f, dep: e.target.value })} required />
        </Field>
        <Field label={t("travel.arrival")}>
          <Input type="datetime-local" min={f.dep} value={f.arr} onChange={(e) => setF({ ...f, arr: e.target.value })} required />
        </Field>
        <div className="grid grid-cols-[1fr,90px] gap-2">
          <Field label={t("travel.price")}>
            <Input type="number" min={0} value={f.price} onChange={(e) => setF({ ...f, price: Number(e.target.value) })} />
          </Field>
          <Field label={t("profile.currency")}>
            <Select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value as typeof f.currency })}>
              <option>EUR</option>
              <option>USD</option>
              <option>TRY</option>
            </Select>
          </Field>
        </div>
        <Field label={t("travel.ticketFile")}>
          <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-dashed bg-card px-3 text-sm text-muted-foreground hover:bg-muted">
            <Paperclip className="h-4 w-4" />
            <span className="truncate">{file ? file.name : t("contracts.chooseFile")}</span>
            <input
              type="file"
              accept="application/pdf,image/*"
              className="hidden"
              onChange={async (e) => {
                const x = e.target.files?.[0];
                if (x) setFile(await readAttachedFile(x));
              }}
            />
          </label>
        </Field>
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
