"use client";

import { BarChart3 } from "lucide-react";
import { useTheme } from "next-themes";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/core/i18n/I18nProvider";
import type { Assignment, Contract, CrewDocument, Rank, Vessel } from "@/domain/types";
import { daysUntil } from "@/lib/utils";

// Doğrulanmış kategorik palet (açık / koyu) ve durum renkleri
const SERIES = {
  light: ["#257de0", "#f47230", "#00b894"],
  dark: ["#338ced", "#e76624", "#00a888"],
};
const STATUS = { critical: "#dc3c3d", serious: "#f18a59", warning: "#fbb315", notice: "#257de0" };

function useChartTheme() {
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return {
    dark,
    series: dark ? SERIES.dark : SERIES.light,
    surface: dark ? "#0f172a" : "#ffffff",
    text: dark ? "#9c9c9c" : "#666666",
    grid: dark ? "#2a2f3a" : "#e8e8e8",
    tooltip: {
      contentStyle: {
        background: dark ? "#1e2433" : "#ffffff",
        border: `1px solid ${dark ? "#2a2f3a" : "#e5e7eb"}`,
        borderRadius: 8,
        fontSize: 12,
        color: dark ? "#efefef" : "#191919",
      },
      cursor: { fill: dark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)" },
    },
  };
}

export function DashboardCharts({
  vessels,
  assignments,
  contracts,
  documents,
  ranks,
}: {
  vessels: Vessel[];
  assignments: Assignment[];
  contracts: Contract[];
  documents: CrewDocument[];
  ranks: Rank[];
}) {
  const { t, locale } = useI18n();
  const th = useChartTheme();
  const [view, setView] = useState<"crew" | "certs" | "contracts">("crew");
  const dept = new Map(ranks.map((r) => [r.id, r.department]));

  // 1) Gemi bazında gemideki mürettebat (departmana göre)
  const byVessel = vessels.map((v) => {
    const on = assignments.filter((a) => a.vesselId === v.id && a.status === "onboard");
    return {
      name: v.name.replace(/^(MV|MT) /, ""),
      deck: on.filter((a) => dept.get(a.rankId) === "deck").length,
      engine: on.filter((a) => dept.get(a.rankId) === "engine").length,
      catering: on.filter((a) => dept.get(a.rankId) === "catering").length,
    };
  });

  // 2) Sertifika bitişleri (gemideki + katılacak personel)
  const active = new Set(assignments.filter((a) => a.status === "onboard" || a.status === "planned").map((a) => a.crewId));
  const left = documents.filter((d) => active.has(d.crewId) && d.expiresAt).map((d) => daysUntil(d.expiresAt!));
  const buckets = [
    { key: "expired", value: left.filter((n) => n < 0).length, color: STATUS.critical },
    { key: "d30", value: left.filter((n) => n >= 0 && n <= 30).length, color: STATUS.serious },
    { key: "d60", value: left.filter((n) => n > 30 && n <= 60).length, color: STATUS.warning },
    { key: "d90", value: left.filter((n) => n > 60 && n <= 90).length, color: STATUS.notice },
  ].map((b) => ({ ...b, label: t(`charts.buckets.${b.key}`) }));

  // 3) Önümüzdeki 6 ayda biten aktif kontratlar
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return {
      key,
      label: d.toLocaleDateString(locale === "tr" ? "tr-TR" : "en-GB", { month: "short" }),
      value: contracts.filter((k) => k.status === "active" && k.endDate.startsWith(key)).length,
    };
  });

  const axis = { tick: { fill: th.text, fontSize: 12 }, axisLine: false, tickLine: false } as const;

  const views = [
    { key: "crew", title: t("charts.crewByVessel") },
    { key: "certs", title: t("charts.certExpiry") },
    { key: "contracts", title: t("charts.contractEnds") },
  ] as const;

  return (
    <Card>
      <CardHeader className="flex-wrap">
        <CardTitle>
          <BarChart3 className="h-4 w-4 text-primary" />
          {views.find((v) => v.key === view)?.title}
        </CardTitle>
        <div className="flex rounded-md border p-0.5 text-xs">
          {views.map((v) => (
            <button
              key={v.key}
              onClick={() => setView(v.key)}
              className={cn("rounded px-2 py-1", view === v.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
            >
              {t(`charts.short.${v.key}`)}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="h-56 pt-2">
        {view === "crew" && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byVessel} margin={{ top: 8, right: 8, left: -20, bottom: 0 }} barCategoryGap="30%">
              <CartesianGrid vertical={false} stroke={th.grid} />
              <XAxis dataKey="name" {...axis} />
              <YAxis allowDecimals={false} {...axis} />
              <Tooltip {...th.tooltip} />
              <Legend
                itemSorter={null}
                wrapperStyle={{ fontSize: 12 }}
                iconType="circle"
                iconSize={8}
                formatter={(v) => <span style={{ color: th.text }}>{v}</span>}
              />
              {(["deck", "engine", "catering"] as const).map((k, i) => (
                <Bar
                  key={k}
                  dataKey={k}
                  name={t(`charts.dept.${k}`)}
                  stackId="crew"
                  fill={th.series[i]}
                  stroke={th.surface}
                  strokeWidth={2}
                  radius={i === 2 ? [4, 4, 0, 0] : 0}
                  maxBarSize={56}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
        {view === "certs" && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={buckets} margin={{ top: 20, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={th.grid} />
              <XAxis dataKey="label" {...axis} interval={0} />
              <YAxis allowDecimals={false} {...axis} />
              <Tooltip {...th.tooltip} formatter={(v) => [v, t("charts.docs")]} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={48}>
                {buckets.map((b) => (
                  <Cell key={b.key} fill={b.color} />
                ))}
                <LabelList dataKey="value" position="top" fill={th.text} fontSize={12} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
        {view === "contracts" && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={months} margin={{ top: 20, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={th.grid} />
              <XAxis dataKey="label" {...axis} />
              <YAxis allowDecimals={false} {...axis} />
              <Tooltip {...th.tooltip} formatter={(v) => [v, t("charts.contracts")]} />
              <Bar dataKey="value" fill={th.series[0]} radius={[4, 4, 0, 0]} maxBarSize={40}>
                <LabelList dataKey="value" position="top" fill={th.text} fontSize={12} formatter={(v) => (Number(v) > 0 ? v : "")} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
