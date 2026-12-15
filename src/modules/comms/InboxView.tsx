"use client";

import { MessageSquarePlus } from "lucide-react";
import { useEffect, useState } from "react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { useSession } from "@/core/auth/session";
import { useRepoQuery } from "@/core/hooks/useRepoQuery";
import { useI18n } from "@/core/i18n/I18nProvider";
import { cn, formatDateTime } from "@/lib/utils";
import { ChatThread } from "./ChatThread";
import { MessagesView } from "./MessagesView";

/** Ofis gelen kutusu: personel ve gemi bazında konuşmalar. Gemi hesabı bu sayfada geminin ofis yazışmasını görür. */
export function InboxView() {
  const { role } = useSession();
  if (role === "vessel") return <MessagesView />;
  return <OfficeInbox />;
}

function OfficeInbox() {
  const { t, locale } = useI18n();
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const crew = new URLSearchParams(window.location.search).get("crew");
    if (crew) setSelected(crew);
  }, []);

  const { data } = useRepoQuery(async (r) => {
    const [messages, crew, ranks, assignments, vessels] = await Promise.all([
      r.messages.list(),
      r.crew.list(),
      r.reference.listRanks(),
      r.assignments.list(),
      r.vessels.list(),
    ]);
    return { messages, crew, ranks, assignments, vessels };
  }, []);
  if (!data) return <Loading />;

  const vesselById = (id: string) => data.vessels.find((v) => v.id === id);
  const name = (id: string) => {
    const c = data.crew.find((x) => x.id === id);
    return c ? `${c.firstName} ${c.lastName}` : (vesselById(id)?.name ?? id);
  };
  const sub = (id: string) => {
    if (vesselById(id)) return t("roles.vessel");
    const c = data.crew.find((x) => x.id === id);
    const a = data.assignments.find((x) => x.crewId === id && (x.status === "onboard" || x.status === "planned"));
    return [data.ranks.find((r) => r.id === c?.rankId)?.code, data.vessels.find((v) => v.id === a?.vesselId)?.name].filter(Boolean).join(" · ");
  };
  const conversations = [...new Set(data.messages.map((m) => m.crewId))]
    .map((crewId) => {
      const list = data.messages.filter((m) => m.crewId === crewId);
      return { crewId, last: list[list.length - 1], unread: list.filter((m) => !m.fromOffice && !m.readAt).length };
    })
    .filter((c) => !query || name(c.crewId).toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr")))
    .sort((a, b) => b.last.createdAt.localeCompare(a.last.createdAt));
  const withoutConversation = data.crew.filter((c) => !data.messages.some((m) => m.crewId === c.id));
  const vesselsWithoutConversation = data.vessels.filter((v) => !data.messages.some((m) => m.crewId === v.id));

  return (
    <>
      <PageHeader title={t("nav.inbox")} subtitle={t("inbox.officeSubtitle")} />
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit">
          <div className="space-y-2 border-b p-3">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("common.search")} />
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 shrink-0 text-primary" />
              <Select value="" onChange={(e) => e.target.value && setSelected(e.target.value)} aria-label={t("inbox.newChat")}>
                <option value="">{t("inbox.newChat")}</option>
                <optgroup label={t("roles.vessel")}>
                  {vesselsWithoutConversation.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={t("roles.crew")}>
                  {withoutConversation.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName}
                    </option>
                  ))}
                </optgroup>
              </Select>
            </div>
          </div>
          <ul className="divide-y">
            {conversations.map((c) => (
              <li key={c.crewId}>
                <button
                  type="button"
                  onClick={() => setSelected(c.crewId)}
                  className={cn("w-full px-4 py-3 text-left hover:bg-muted/60", selected === c.crewId && "bg-accent")}
                >
                  <p className="flex items-center justify-between gap-2 text-sm font-medium">
                    <span className="truncate">{name(c.crewId)}</span>
                    {c.unread > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{c.unread}</span>}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{sub(c.crewId)}</p>
                  <p className="truncate text-xs">
                    {c.last.fromOffice && `${t("inbox.you")}: `}
                    {c.last.body || c.last.file?.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{formatDateTime(c.last.createdAt, locale)}</p>
                </button>
              </li>
            ))}
            {conversations.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">{t("inbox.noConversations")}</li>}
          </ul>
        </Card>
        {selected ? (
          <div>
            <p className="mb-2 text-sm font-semibold">
              {name(selected)} <span className="font-normal text-muted-foreground">· {sub(selected)}</span>
            </p>
            <ChatThread key={selected} crewId={selected} viewerIsOffice className="h-[calc(100vh-16rem)]" />
          </div>
        ) : (
          <Card className="flex items-center justify-center p-10 text-sm text-muted-foreground">{t("inbox.pick")}</Card>
        )}
      </div>
    </>
  );
}
