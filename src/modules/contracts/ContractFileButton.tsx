"use client";

import { Paperclip, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/core/auth/session";
import { notifyDataChanged } from "@/core/events";
import { useI18n } from "@/core/i18n/I18nProvider";
import { can } from "@/core/rbac/permissions";
import { getRepositories } from "@/data/provider";
import type { Contract } from "@/domain/types";
import { AttachedFileViewer } from "@/modules/files/AttachedFileViewer";
import { readAttachedFile } from "@/modules/files/fileUtils";

/** İmzalı kontrat: varsa "Ek" ile açılır, yoksa (yetkiliyse) yüklenir */
export function ContractFileButton({ contract }: { contract: Contract }) {
  const { t } = useI18n();
  const { role } = useSession();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const canManage = can(role, "contracts.manage");

  async function onPick(file?: File) {
    if (!file) return;
    const signedFile = await readAttachedFile(file);
    await getRepositories().contracts.update(contract.id, { signedFile });
    notifyDataChanged();
  }

  return (
    <span className="inline-flex items-center gap-1">
      {contract.signedFile && (
        <Button variant="outline" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => setOpen(true)} title={contract.signedFile.name}>
          <Paperclip className="h-3.5 w-3.5" />
          {t("docs.attachment")}
        </Button>
      )}
      {canManage && (
        <>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-xs"
            onClick={() => input.current?.click()}
            title={contract.signedFile ? t("contracts.replaceFile") : t("contracts.uploadFile")}
          >
            <Upload className="h-3.5 w-3.5" />
            {!contract.signedFile && t("contracts.uploadShort")}
          </Button>
          <input ref={input} type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => onPick(e.target.files?.[0])} />
        </>
      )}
      {!contract.signedFile && !canManage && <span className="text-xs text-muted-foreground">—</span>}
      {open && contract.signedFile && <AttachedFileViewer file={contract.signedFile} onClose={() => setOpen(false)} />}
    </span>
  );
}
