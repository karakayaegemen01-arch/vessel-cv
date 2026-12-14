"use client";

import { FileDown, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { Contract } from "@/domain/types";
import { formatDate, formatMoney } from "@/lib/utils";
import { readAttachedFile } from "@/modules/files/fileUtils";
import { openContractPdf } from "./pdf";
import { signingStatus, uploadCrewSigned } from "./service";
import { SigningCell } from "./SigningCell";

/** Mürettebat: kendi kontratları. Ofisin imzalayıp gönderdiği kontratı imzalayıp (foto/PDF) kendisi yükler. */
export function MyContractView() {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const fileInput = useRef<HTMLInputElement>(null);
  const pending = useRef<Contract | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const { data } = useRepoQuery(async (r) => {
    const [contracts, crew, ranks, vessels, documents, assignments] = await Promise.all([
      r.contracts.list(),
      r.crew.list(),
      r.reference.listRanks(),
      r.vessels.list({ includeArchived: true }),
      r.documents.list(),
      r.assignments.list(),
    ]);
    return { contracts, crew, ranks, vessels, documents, assignments };
  }, []);
  if (!data || !user) return <Loading />;

  const me = data.crew.find((c) => c.id === user.crewMemberId);
  const mine = data.contracts.filter((k) => k.crewId === user.crewMemberId).sort((a, b) => b.startDate.localeCompare(a.startDate));

  async function pdf(k: Contract) {
    if (!me) return;
    setBusy(`pdf-${k.id}`);
    await openContractPdf({
      contract: k,
      crew: me,
      rank: data!.ranks.find((r) => r.id === k.rankId),
      vessel: data!.vessels.find((v) => v.id === k.vesselId),
      documents: data!.documents.filter((d) => d.crewId === k.crewId),
      assignment: data!.assignments.find((a) => a.contractId === k.id),
      original: k.extendsContractId ? data!.contracts.find((x) => x.id === k.extendsContractId) : undefined,
    });
    setBusy(null);
  }

  async function onFile(file?: File) {
    const k = pending.current;
    if (!file || !k) return;
    setBusy(`up-${k.id}`);
    await uploadCrewSigned(k, await readAttachedFile(file), user!.fullName);
    pending.current = null;
    if (fileInput.current) fileInput.current.value = "";
    setBusy(null);
  }

  return (
    <>
      <PageHeader title={t("nav.myContract")} subtitle={t("myContract.subtitle")} />
      <div className="space-y-3">
        {mine.length === 0 && <p className="text-sm text-muted-foreground">{t("myContract.none")}</p>}
        {mine.map((k) => {
          const st = signingStatus(k);
          return (
            <Card key={k.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">
                    {data.vessels.find((v) => v.id === k.vesselId)?.name} · {data.ranks.find((r) => r.id === k.rankId)?.name[locale]}
                    {k.extendsContractId && <span className="ml-1 text-xs font-medium text-primary">· {t("signing.extension")}</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(k.startDate, locale)} – {formatDate(k.endDate, locale)} · {t("contracts.months", { n: k.durationMonths })} ·{" "}
                    {formatMoney(k.basicWage, k.currency, locale)}
                  </p>
                </div>
                <SigningCell contract={k} />
              </div>
              {st === "at_vessel" && (
                <p className="mt-3 rounded-md bg-sky-50 p-2 text-xs text-sky-900 dark:bg-sky-950/40 dark:text-sky-200">{t("myContract.signHint")}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={busy === `pdf-${k.id}`} onClick={() => pdf(k)}>
                  <FileDown className="h-4 w-4" />
                  {t("signing.pdf")}
                </Button>
                {st === "at_vessel" && (
                  <Button
                    size="sm"
                    disabled={busy === `up-${k.id}`}
                    onClick={() => {
                      pending.current = k;
                      fileInput.current?.click();
                    }}
                  >
                    <Upload className="h-4 w-4" />
                    {t("myContract.upload")}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      <input ref={fileInput} type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
    </>
  );
}
