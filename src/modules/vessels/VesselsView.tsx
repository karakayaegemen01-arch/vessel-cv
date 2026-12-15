"use client";

import Link from "next/link";
import { ArchiveRestore, ImagePlus, Pencil, Plus, Ship, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { Assignment, Contact, CrewMember, Rank, SafeManningRequirement, Vessel, VesselType } from "@/domain/types";
import { cn } from "@/lib/utils";
import { defaultImageFor, removeVessel, resizeImage, restoreVessel, saveVessel, type ManningRow, type VesselInput } from "./service";

const TYPES: VesselType[] = ["bulk_carrier", "general_cargo", "container", "chemical_tanker", "oil_tanker", "lpg_carrier"];

/** Admin: filodaki gemiler. Gemi ekle / düzenle / filodan çıkar, kadro (crew list) tanımı. */
export function VesselsView() {
  const { t, locale } = useI18n();
  const [editing, setEditing] = useState<Vessel | "new" | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const { data } = useRepoQuery(async (r) => {
    const [vessels, manning, ranks, assignments, crew, contacts] = await Promise.all([
      r.vessels.list({ includeArchived: true }),
      r.vessels.listSafeManning(),
      r.reference.listRanks(),
      r.assignments.list(),
      r.crew.list(),
      r.reference.listContacts(),
    ]);
    return { vessels, manning, ranks, assignments, crew, contacts };
  }, []);
  if (!data) return <Loading />;

  const list = data.vessels.filter((v) => !!v.archived === showArchived);

  return (
    <>
      <PageHeader
        title={t("nav.vessels")}
        subtitle={t("vessels.subtitle")}
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus className="h-4 w-4" />
            {t("vessels.add")}
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          {t("vessels.showArchived", { n: data.vessels.filter((v) => v.archived).length })}
        </label>
        {message && <p className="rounded-md bg-amber-50 px-3 py-1.5 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">{message}</p>}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((v) => {
          const req = data.manning.filter((m) => m.vesselId === v.id);
          const required = req.reduce((n, m) => n + m.requiredCount, 0);
          const onboard = data.assignments.filter((a) => a.vesselId === v.id && a.status === "onboard").length;
          return (
            <Card key={v.id} className="overflow-hidden" data-vessel={v.name}>
              <div className="relative h-36 bg-slate-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.imageUrl} alt={v.name} className="h-full w-full object-cover" />
                {v.archived && <Badge className="absolute left-2 top-2">{t("vessels.archived")}</Badge>}
              </div>
              <div className="space-y-2 p-4">
                <div>
                  <p className="font-semibold">{v.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {t(`fleet.types.${v.type}`)} · IMO {v.imoNo} · {v.flag}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {v.dwt.toLocaleString(locale)} DWT · {v.grossTonnage ? `${v.grossTonnage.toLocaleString(locale)} GT · ` : ""}
                    {v.builtYear}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Users className="h-4 w-4 text-primary" />
                  {t("vessels.manningSummary", { req: required, onboard })}
                  {required > onboard && <Badge tone="orange">{t("vessels.missing", { n: required - onboard })}</Badge>}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {!v.archived ? (
                    <>
                      <Button variant="outline" size="sm" onClick={() => setEditing(v)}>
                        <Pencil className="h-3.5 w-3.5" />
                        {t("vessels.edit")}
                      </Button>
                      <Link href={`/office/fleet/${v.id}`} className="inline-flex h-8 items-center gap-1 rounded-md border px-3 text-xs hover:bg-muted">
                        <Ship className="h-3.5 w-3.5" />
                        {t("vessels.crewList")}
                      </Link>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="ml-auto text-red-600"
                        onClick={async () => {
                          const res = await removeVessel(v.id);
                          setMessage(t(`vessels.removeResult.${res}`, { name: v.name }));
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t("vessels.remove")}
                      </Button>
                    </>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => restoreVessel(v.id)}>
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      {t("vessels.restore")}
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
        {list.length === 0 && <p className="text-sm text-muted-foreground">{t("common.noItems")}</p>}
      </div>

      {editing && (
        <Dialog
          open
          onClose={() => setEditing(null)}
          title={<p className="font-semibold">{editing === "new" ? t("vessels.add") : t("vessels.editTitle", { name: editing.name })}</p>}
        >
          <VesselForm
            vessel={editing === "new" ? null : editing}
            ranks={data.ranks}
            manning={editing === "new" ? [] : data.manning.filter((m) => m.vesselId === editing.id)}
            contacts={data.contacts}
            assignments={data.assignments}
            crew={data.crew}
            onDone={(name) => {
              setEditing(null);
              setMessage(t("vessels.saved", { name }));
            }}
            onCancel={() => setEditing(null)}
          />
        </Dialog>
      )}
    </>
  );
}

function VesselForm({
  vessel,
  ranks,
  manning,
  contacts,
  assignments,
  crew,
  onDone,
  onCancel,
}: {
  vessel: Vessel | null;
  ranks: Rank[];
  manning: SafeManningRequirement[];
  contacts: Contact[];
  assignments: Assignment[];
  crew: CrewMember[];
  onDone: (name: string) => void;
  onCancel: () => void;
}) {
  const { t, locale } = useI18n();
  const supts = contacts.filter((c) => c.type === "superintendent");
  const [f, setF] = useState<VesselInput>({
    name: vessel?.name ?? "",
    imoNo: vessel?.imoNo ?? "",
    flag: vessel?.flag ?? "",
    type: vessel?.type ?? "bulk_carrier",
    dwt: vessel?.dwt ?? 0,
    grossTonnage: vessel?.grossTonnage,
    builtYear: vessel?.builtYear ?? new Date().getFullYear(),
    superintendentId: vessel?.superintendentId ?? supts[0]?.id ?? "",
    imageUrl: vessel?.imageUrl ?? "",
    portOfRegistry: vessel?.portOfRegistry ?? "",
    registryNo: vessel?.registryNo ?? "",
    callSign: vessel?.callSign ?? "",
    mmsi: vessel?.mmsi ?? "",
    classSociety: vessel?.classSociety ?? "",
  });
  const [counts, setCounts] = useState<Record<string, number>>(Object.fromEntries(manning.map((m) => [m.rankId, m.requiredCount])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof VesselInput>(k: K, v: VesselInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const total = Object.values(counts).reduce((n, c) => n + (c || 0), 0);
  const onboard = vessel ? assignments.filter((a) => a.vesselId === vessel.id && a.status === "onboard") : [];

  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!/^\d{7}$/.test(f.imoNo.trim())) return setError(t("vessels.imoInvalid"));
        setBusy(true);
        const rows: ManningRow[] = Object.entries(counts).map(([rankId, requiredCount]) => ({ rankId, requiredCount: requiredCount || 0 }));
        const saved = await saveVessel(vessel?.id ?? null, { ...f, imoNo: f.imoNo.trim(), imageUrl: f.imageUrl || defaultImageFor(f.type) }, rows);
        onDone(saved.name);
      }}
    >
      <section className="grid gap-3 sm:grid-cols-3">
        <Field label={t("vessels.f.name")} className="sm:col-span-2">
          <Input required value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="MV …" />
        </Field>
        <Field label={t("vessels.f.type")}>
          <Select value={f.type} onChange={(e) => set("type", e.target.value as VesselType)}>
            {TYPES.map((x) => (
              <option key={x} value={x}>
                {t(`fleet.types.${x}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="IMO No">
          <Input required inputMode="numeric" value={f.imoNo} onChange={(e) => set("imoNo", e.target.value)} placeholder="9634512" />
        </Field>
        <Field label={t("vessels.f.flag")}>
          <Input required value={f.flag} onChange={(e) => set("flag", e.target.value)} placeholder="Malta" />
        </Field>
        <Field label={t("vessels.f.callSign")}>
          <Input value={f.callSign} onChange={(e) => set("callSign", e.target.value)} />
        </Field>
        <Field label="MMSI">
          <Input value={f.mmsi} onChange={(e) => set("mmsi", e.target.value)} />
        </Field>
        <Field label="DWT">
          <Input type="number" min={0} step="any" required value={f.dwt || ""} onChange={(e) => set("dwt", Number(e.target.value))} />
        </Field>
        <Field label={t("vessels.f.gt")}>
          <Input
            type="number"
            min={0}
            step="any"
            value={f.grossTonnage ?? ""}
            onChange={(e) => set("grossTonnage", e.target.value ? Number(e.target.value) : undefined)}
          />
        </Field>
        <Field label={t("vessels.f.built")}>
          <Input type="number" min={1950} max={2100} required value={f.builtYear} onChange={(e) => set("builtYear", Number(e.target.value))} />
        </Field>
        <Field label={t("vessels.f.port")}>
          <Input value={f.portOfRegistry} onChange={(e) => set("portOfRegistry", e.target.value)} />
        </Field>
        <Field label={t("vessels.f.registryNo")}>
          <Input value={f.registryNo} onChange={(e) => set("registryNo", e.target.value)} />
        </Field>
        <Field label={t("vessels.f.class")}>
          <Input value={f.classSociety} onChange={(e) => set("classSociety", e.target.value)} placeholder="DNV, BV, LR…" />
        </Field>
        <Field label={t("vessels.f.supt")} className="sm:col-span-2">
          <Select value={f.superintendentId} onChange={(e) => set("superintendentId", e.target.value)}>
            {supts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("vessels.f.photo")}>
          <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 text-sm hover:bg-muted">
            <ImagePlus className="h-4 w-4 text-primary" />
            <span className="truncate">{f.imageUrl.startsWith("data:") ? t("vessels.photoChosen") : t("vessels.pickPhoto")}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) set("imageUrl", await resizeImage(file));
              }}
            />
          </label>
        </Field>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold">{t("vessels.manningTitle")}</h3>
          <span className="text-xs text-muted-foreground">{t("vessels.manningTotal", { n: total })}</span>
        </div>
        <p className="mb-2 text-xs text-muted-foreground">{t("vessels.manningHint")}</p>
        <div className="divide-y rounded-lg border">
          {ranks.map((r) => {
            const people = onboard.filter((a) => a.rankId === r.id).map((a) => crew.find((c) => c.id === a.crewId));
            const need = counts[r.id] || 0;
            return (
              <div key={r.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm" data-rank={r.code}>
                <span className="w-14 font-medium">{r.code}</span>
                <span className="w-32 text-xs text-muted-foreground">{r.name[locale]}</span>
                <Input
                  type="number"
                  min={0}
                  max={20}
                  className="h-8 w-20"
                  value={need || ""}
                  placeholder="0"
                  aria-label={`${r.code} ${t("vessels.count")}`}
                  onChange={(e) => setCounts((c) => ({ ...c, [r.id]: Math.max(0, Number(e.target.value) || 0) }))}
                />
                <span className="flex flex-1 flex-wrap gap-1">
                  {people.map((p) => p && <Badge key={p.id} tone="green">{`${p.firstName} ${p.lastName}`}</Badge>)}
                  {Array.from({ length: Math.max(0, need - people.length) }).map((_, i) => (
                    <Badge key={i} tone="orange">
                      {t("vessels.vacant")}
                    </Badge>
                  ))}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className={cn("flex justify-end gap-2")}>
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={busy}>
          {t("common.save")}
        </Button>
      </div>
    </form>
  );
}
