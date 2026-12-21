"use client";

import { CheckCheck, Paperclip, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { AttachedFile } from "@/domain/types";
import { cn, formatDateTime } from "@/lib/utils";
import { AttachedFileViewer } from "@/modules/files/AttachedFileViewer";
import { readAttachedFile } from "@/modules/files/fileUtils";
import { markConversationRead, sendMessage } from "./service";

/** Bir personelin ofisle yazışması. viewerIsOffice: ofis tarafından mı bakılıyor */
export function ChatThread({ crewId, viewerIsOffice, className }: { crewId: string; viewerIsOffice: boolean; className?: string }) {
  const { t, locale } = useI18n();
  const { user } = useSession();
  const [text, setText] = useState("");
  const [file, setFile] = useState<AttachedFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<AttachedFile | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const { data } = useRepoQuery((r) => r.messages.list({ crewId }), [crewId]);
  const unreadFromOther = (data ?? []).some((m) => m.fromOffice !== viewerIsOffice && !m.readAt);
  useEffect(() => {
    if (unreadFromOther) markConversationRead(crewId, viewerIsOffice);
  }, [unreadFromOther, crewId, viewerIsOffice]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [data?.length]);

  if (!data || !user) return <Loading />;

  async function send() {
    if (!text.trim() && !file) return;
    setBusy(true);
    await sendMessage({ crewId, body: text.trim(), file: file ?? undefined }, user!, viewerIsOffice);
    setText("");
    setFile(null);
    setBusy(false);
  }

  return (
    <div className={cn("flex min-h-[420px] flex-col rounded-lg border bg-card", className)}>
      <div className="flex-1 space-y-2 overflow-y-auto p-4" data-testid="chat-messages">
        {data.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{t("inbox.empty")}</p>}
        {data.map((m) => {
          const mine = m.fromOffice === viewerIsOffice;
          return (
            <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-3 py-2 text-sm",
                  mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-muted",
                )}
              >
                {!mine && <p className="mb-0.5 text-[11px] font-semibold opacity-80">{viewerIsOffice ? m.fromName : `${m.fromName} · ${t("inbox.office")}`}</p>}
                {m.body && <p className="whitespace-pre-line">{m.body}</p>}
                {m.file && (
                  <button type="button" onClick={() => setViewing(m.file!)} className="mt-1 inline-flex items-center gap-1 text-xs underline">
                    <Paperclip className="h-3 w-3" />
                    {m.file.name}
                  </button>
                )}
                <p className={cn("mt-0.5 flex items-center justify-end gap-1 text-[10px]", mine ? "text-primary-foreground/70" : "text-muted-foreground")}>
                  {mine && viewerIsOffice && m.fromName !== user.fullName && `${m.fromName} · `}
                  {formatDateTime(m.createdAt, locale)}
                  {mine && m.readAt && <CheckCheck className="h-3 w-3" aria-label={t("inbox.read")} />}
                  {m.queued && <span className="font-semibold">• {t("pwa.queued")}</span>}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <div className="border-t p-3">
        {file && (
          <p className="mb-2 flex items-center gap-1 text-xs text-muted-foreground">
            <Paperclip className="h-3 w-3" />
            {file.name}
            <button type="button" className="ml-2 underline" onClick={() => setFile(null)}>
              {t("common.delete")}
            </button>
          </p>
        )}
        <div className="flex items-end gap-2">
          <label className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border hover:bg-muted" title={t("inbox.attach")}>
            <Paperclip className="h-4 w-4" />
            <input
              type="file"
              className="hidden"
              accept="image/*,application/pdf"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setFile(await readAttachedFile(f));
              }}
            />
          </label>
          <Textarea
            className="min-h-[40px] flex-1"
            rows={1}
            value={text}
            placeholder={t("inbox.placeholder")}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <Button onClick={send} disabled={busy || (!text.trim() && !file)} aria-label={t("inbox.send")}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {viewing && <AttachedFileViewer file={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
