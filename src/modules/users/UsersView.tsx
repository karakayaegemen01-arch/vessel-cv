"use client";

import { KeyRound, Power, UserPlus } from "lucide-react";
import { useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { Role, User } from "@/domain/types";
import { formatDateTime } from "@/lib/utils";
import { CredentialsCard } from "./CredentialsCard";
import { NewAccountForm } from "./NewAccountForm";
import { resetPassword, setActive } from "./service";

const ROLE_TONE: Record<Role, BadgeTone> = { admin: "red", crewing: "orange", vessel: "blue", crew: "neutral" };

export function UsersView() {
  const { t, locale } = useI18n();
  const { user: me } = useSession();
  const [creating, setCreating] = useState(false);
  const [creds, setCreds] = useState<{ name: string; phone: string; password: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState<User | null>(null);
  const [roleFilter, setRoleFilter] = useState<Role | "">("");

  const { data } = useRepoQuery(async (r) => {
    const [users, crew, ranks, vessels] = await Promise.all([r.users.list(), r.crew.list(), r.reference.listRanks(), r.vessels.list()]);
    return { users, crew, ranks, vessels };
  }, []);
  if (!data) return <Loading />;

  const rows = [...data.users].filter((u) => !roleFilter || u.role === roleFilter).sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  const withoutAccount = data.crew.filter((c) => !data.users.some((u) => u.crewMemberId === c.id)).length;

  return (
    <>
      <PageHeader
        title={t("users.title")}
        subtitle={t("users.subtitle", { n: data.users.length, m: withoutAccount })}
        actions={
          <Button onClick={() => setCreating(true)}>
            <UserPlus className="h-4 w-4" />
            {t("users.newAccount")}
          </Button>
        }
      />

      <div className="mb-3 flex flex-wrap gap-2">
        {(["", "admin", "crewing", "vessel", "crew"] as const).map((r) => (
          <Button key={r || "all"} size="sm" variant={roleFilter === r ? "default" : "outline"} onClick={() => setRoleFilter(r)}>
            {r ? t(`roles.${r}`) : t("users.allRoles")}
          </Button>
        ))}
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">{t("users.colName")}</th>
              <th className="px-4 py-2.5 font-medium">{t("users.colRole")}</th>
              <th className="px-4 py-2.5 font-medium">{t("auth.phone")}</th>
              <th className="px-4 py-2.5 font-medium">{t("users.colStatus")}</th>
              <th className="hidden px-4 py-2.5 font-medium md:table-cell">{t("users.colLastLogin")}</th>
              <th className="px-4 py-2.5 text-right font-medium">{t("users.colActions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((u) => (
              <tr key={u.id} className={u.active === false ? "opacity-60" : ""}>
                <td className="whitespace-nowrap px-4 py-3 font-medium">{u.fullName}</td>
                <td className="px-4 py-3">
                  <Badge tone={ROLE_TONE[u.role]}>{t(`roles.${u.role}`)}</Badge>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{u.phone}</td>
                <td className="px-4 py-3">
                  {u.active === false ? (
                    <Badge tone="neutral">{t("users.status.inactive")}</Badge>
                  ) : u.mustChangePassword ? (
                    <Badge tone="yellow">{t("users.status.mustChange")}</Badge>
                  ) : (
                    <Badge tone="green">{t("users.status.active")}</Badge>
                  )}
                </td>
                <td className="hidden whitespace-nowrap px-4 py-3 text-muted-foreground md:table-cell">
                  {u.lastLoginAt ? formatDateTime(u.lastLoginAt, locale) : "—"}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <Button variant="outline" size="sm" onClick={() => setConfirmReset(u)} disabled={u.id === me?.id}>
                      <KeyRound className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{t("users.resetPassword")}</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setActive(u.id, u.active === false)}
                      disabled={u.id === me?.id}
                      title={u.active === false ? t("users.activate") : t("users.deactivate")}
                    >
                      <Power className={`h-3.5 w-3.5 ${u.active === false ? "text-emerald-600" : "text-red-600"}`} />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {creating && (
        <Dialog open onClose={() => setCreating(false)} title={<p className="font-semibold">{t("users.newAccount")}</p>}>
          <NewAccountForm
            crew={data.crew}
            ranks={data.ranks}
            users={data.users}
            vessels={data.vessels}
            onCancel={() => setCreating(false)}
            onCreated={(c) => {
              setCreating(false);
              setCreds(c);
            }}
          />
        </Dialog>
      )}

      {confirmReset && (
        <Dialog open onClose={() => setConfirmReset(null)} title={<p className="font-semibold">{t("users.resetPassword")}</p>}>
          <p className="text-sm">{t("users.resetConfirm", { name: confirmReset.fullName })}</p>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmReset(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={async () => {
                const pw = await resetPassword(confirmReset.id);
                setCreds({ name: confirmReset.fullName, phone: confirmReset.phone, password: pw });
                setConfirmReset(null);
              }}
            >
              {t("users.resetPassword")}
            </Button>
          </div>
        </Dialog>
      )}

      {creds && (
        <Dialog open onClose={() => setCreds(null)} title={<p className="font-semibold">{creds.name}</p>}>
          <CredentialsCard {...creds} />
        </Dialog>
      )}
    </>
  );
}
