"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "@/core/auth/session";
import { masterOnboardVesselId } from "./masterAccess";
import { BellRing, FileX, UserPlus, Users } from "lucide-react";
import { Loading } from "@/components/shared/Loading";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useI18n } from "@/core/i18n/I18nProvider";
import { crewAlerts } from "@/domain/rules/crew";
import { useFleetData } from "./useFleetData";

/** Filo giriş ekranı: gemi fotoğrafları. Bir gemiye tıklanınca mürettebat listesi açılır. */
export function FleetView() {
  const { t } = useI18n();
  const { data } = useFleetData();
  const { user, role } = useSession();
  const router = useRouter();
  const masterVessel = data && role === "master" ? masterOnboardVesselId(user, data.assignments) : null;

  // Kaptan doğrudan görevde olduğu geminin crew list'ine yönlendirilir
  useEffect(() => {
    if (masterVessel) router.replace(`/office/fleet/${masterVessel}`);
  }, [masterVessel, router]);

  if (!data) return <Loading />;
  if (role === "master") {
    return masterVessel ? <Loading /> : <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">{t("fleet.masterNotOnboard")}</p>;
  }

  return (
    <>
      <PageHeader title={t("fleet.title")} subtitle={t("fleet.landingSubtitle")} />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {data.vessels.map((v) => {
          const onboard = data.assignments.filter((a) => a.vesselId === v.id && a.status === "onboard");
          const alerts = onboard.map((a) => crewAlerts(a.crewId, a, data));
          const requestCount = alerts.filter((x) => x.openRequests.length > 0).length;
          const docCount = alerts.filter((x) => x.expiredDocs.length > 0).length;
          const reliefCount = alerts.filter((x) => x.relief).length;
          return (
            <Link key={v.id} href={`/office/fleet/${v.id}`} className="group">
              <Card className="overflow-hidden transition-shadow group-hover:shadow-lg group-focus-visible:ring-2 group-focus-visible:ring-primary">
                <div className="relative aspect-[16/9] overflow-hidden bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={v.imageUrl} alt={v.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4">
                    <p className="text-lg font-semibold text-white">{v.name}</p>
                    <p className="text-xs text-white/80">
                      {t(`fleet.types.${v.type}`)} · {v.flag} · IMO {v.imoNo}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 p-3">
                  <Badge tone="blue">
                    <Users className="h-3 w-3" />
                    {t("fleet.onboardCount", { n: onboard.length })}
                  </Badge>
                  {requestCount > 0 && (
                    <Badge tone="yellow">
                      <BellRing className="h-3 w-3" />
                      {t("fleet.alertRequests", { n: requestCount })}
                    </Badge>
                  )}
                  {docCount > 0 && (
                    <Badge tone="red">
                      <FileX className="h-3 w-3" />
                      {t("fleet.alertDocs", { n: docCount })}
                    </Badge>
                  )}
                  {reliefCount > 0 && (
                    <Badge tone="green">
                      <UserPlus className="h-3 w-3" />
                      {t("fleet.alertRelief", { n: reliefCount })}
                    </Badge>
                  )}
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </>
  );
}
