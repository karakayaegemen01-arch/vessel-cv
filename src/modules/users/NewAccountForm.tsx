"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { CrewMember, Rank, User } from "@/domain/types";
import { createAccount } from "./service";

export function NewAccountForm({
  crew,
  ranks,
  users,
  onCancel,
  onCreated,
}: {
  crew: CrewMember[];
  ranks: Rank[];
  users: User[];
  onCancel: () => void;
  onCreated: (result: { name: string; phone: string; password: string }) => void;
}) {
  const { t, locale } = useI18n();
  const withoutAccount = useMemo(() => crew.filter((c) => !users.some((u) => u.crewMemberId === c.id)), [crew, users]);
  const [mode, setMode] = useState<"existing" | "new">(withoutAccount.length ? "existing" : "new");
  const [crewId, setCrewId] = useState(withoutAccount[0]?.id ?? "");
  const [phone, setPhone] = useState(withoutAccount[0]?.phone ?? "");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [rankId, setRankId] = useState(ranks.find((r) => r.id === "r-ab")?.id ?? ranks[0]?.id ?? "");
  const [birthDate, setBirthDate] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const selected = crew.find((c) => c.id === crewId);
  const role = (mode === "existing" ? selected?.rankId : rankId) === "r-mstr" ? "master" : "crew";

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const res = await createAccount({
      role,
      phone,
      crewMemberId: mode === "existing" ? crewId : undefined,
      newCrew: mode === "new" ? { firstName, lastName, rankId, birthDate, phone, city } : undefined,
    });
    setBusy(false);
    if (!res.ok) return setError(t(`users.errors.${res.error}`));
    onCreated({ name: res.user.fullName, phone: res.user.phone, password: res.tempPassword });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="inline-flex rounded-md border p-0.5 text-sm">
        {(["existing", "new"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded px-3 py-1.5 ${mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
          >
            {t(`users.mode.${m}`)}
          </button>
        ))}
      </div>

      {mode === "existing" ? (
        withoutAccount.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("users.allHaveAccounts")}</p>
        ) : (
          <Field label={t("users.pickCrew")}>
            <Select
              value={crewId}
              onChange={(e) => {
                setCrewId(e.target.value);
                setPhone(crew.find((c) => c.id === e.target.value)?.phone ?? "");
              }}
            >
              {withoutAccount.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.firstName} {c.lastName} · {ranks.find((r) => r.id === c.rankId)?.code}
                </option>
              ))}
            </Select>
          </Field>
        )
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("users.firstName")}>
            <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
          </Field>
          <Field label={t("users.lastName")}>
            <Input value={lastName} onChange={(e) => setLastName(e.target.value)} required />
          </Field>
          <Field label={t("users.rank")}>
            <Select value={rankId} onChange={(e) => setRankId(e.target.value)}>
              {ranks.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} · {r.name[locale]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("users.birthDate")}>
            <Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required />
          </Field>
          <Field label={t("users.city")} className="sm:col-span-2">
            <Input value={city} onChange={(e) => setCity(e.target.value)} required />
          </Field>
        </div>
      )}

      <Field label={t("auth.phone")} hint={t("users.phoneHint")} error={error}>
        <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+90 5xx xxx xx xx" required />
      </Field>

      <p className="text-xs text-muted-foreground">{t("users.roleAuto", { role: t(`roles.${role}`) })}</p>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={busy || (mode === "existing" && !crewId)}>
          {t("users.createButton")}
        </Button>
      </div>
    </form>
  );
}
