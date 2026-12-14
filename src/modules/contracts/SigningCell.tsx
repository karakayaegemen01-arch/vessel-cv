"use client";

import { CheckCircle2, Paperclip } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { AttachedFile, Contract } from "@/domain/types";
import { formatDateTime } from "@/lib/utils";
import { AttachedFileViewer } from "@/modules/files/AttachedFileViewer";
import { signingStatus } from "./service";

/** İmza durumu rozeti + ofis / personel imzalı dosyalar için "Ek" butonları */
export function SigningCell({ contract }: { contract: Contract }) {
  const { t, locale } = useI18n();
  const [viewing, setViewing] = useState<AttachedFile | null>(null);
  const st = signingStatus(contract);
  const s = contract.signing;

  return (
    <div className="space-y-1.5">
      {st === "valid" ? (
        <Badge tone="green">
          <CheckCircle2 className="h-3 w-3" />
          {t("signing.valid")}
        </Badge>
      ) : st === "at_vessel" ? (
        <Badge tone="blue">{t("signing.atVessel")}</Badge>
      ) : (
        <Badge tone="yellow">{t("signing.preparing")}</Badge>
      )}
      <div className="flex flex-wrap gap-1">
        {s?.officeFile && (
          <Button
            variant="outline"
            size="sm"
            className="h-6 gap-1 px-1.5 text-[11px]"
            onClick={() => setViewing(s.officeFile!)}
            title={s.officeSignedAt ? `${t("signing.office")} · ${formatDateTime(s.officeSignedAt, locale)}` : undefined}
          >
            <Paperclip className="h-3 w-3" />
            {t("docs.attachment")} · {t("signing.officeShort")}
          </Button>
        )}
        {s?.crewFile && (
          <Button
            variant="outline"
            size="sm"
            className="h-6 gap-1 px-1.5 text-[11px]"
            onClick={() => setViewing(s.crewFile!)}
            title={s.crewSignedAt ? `${t("signing.crew")} · ${formatDateTime(s.crewSignedAt, locale)}` : undefined}
          >
            <Paperclip className="h-3 w-3" />
            {t("docs.attachment")} · {t("signing.crewShort")}
          </Button>
        )}
      </div>
      {viewing && <AttachedFileViewer file={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
