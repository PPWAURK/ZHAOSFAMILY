"use client";

import { useMemo } from "react";

import { ROW_HEIGHT } from "./BarList";
import EChart, { clip, FONT_MONO, FONT_SERIF, TOOLTIP, escapeHtml } from "./EChart";

export type StackSegment = { key: string; name: string; value: number; color: string };
export type StackRow = { key: string; label: string; segments: StackSegment[] };

type StackedBarsProps = {
  rows: StackRow[];
  /** Fill every row to 100% instead of scaling against the largest row. */
  normalize?: boolean;
  label: string;
};

const PAD = 12;

export default function StackedBars({ rows, normalize = false, label }: StackedBarsProps) {
  const option = useMemo(() => {
    const segments = new Map<string, StackSegment>();
    rows.forEach((row) => row.segments.forEach((segment) => segments.set(segment.key, segment)));
    const totals = rows.map((row) => row.segments.reduce((sum, segment) => sum + segment.value, 0));
    return {
      grid: { left: 8, right: 44, top: 8, bottom: 4, containLabel: true },
      tooltip: {
        ...TOOLTIP,
        trigger: "item",
        formatter: (params: { seriesName: string; data: { raw: number }; name: string }) =>
          `<b>${escapeHtml(params.name)}</b><br/>${escapeHtml(params.seriesName)}: ${params.data.raw}`,
      },
      xAxis: { type: "value", show: false, max: normalize ? 100 : Math.max(1, ...totals) },
      yAxis: {
        type: "category",
        inverse: true,
        data: rows.map((row) => row.label),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          fontFamily: FONT_SERIF,
          fontSize: 12,
          color: "#0a0a0a",
          formatter: (value: string) => clip(value),
        },
      },
      series: [...segments.values()].map((segment, index, all) => ({
        name: segment.name,
        type: "bar",
        stack: "total",
        stackStrategy: "all",
        barWidth: 14,
        data: rows.map((row, rowIndex) => {
          const raw = row.segments.find((item) => item.key === segment.key)?.value ?? 0;
          return normalize
            ? { value: (raw / Math.max(totals[rowIndex] ?? 1, 1)) * 100, raw }
            : { value: raw, raw };
        }),
        itemStyle: { color: segment.color, borderColor: "#ffffff", borderWidth: 1 },
        emphasis: { focus: "series" },
        label:
          index === all.length - 1
            ? {
                show: true,
                position: "right",
                fontFamily: FONT_MONO,
                fontSize: 11,
                color: "#0a0a0a",
                formatter: (params: { dataIndex: number }) =>
                  String(totals[params.dataIndex] ?? ""),
              }
            : undefined,
      })),
    };
  }, [rows, normalize]);

  return <EChart option={option} height={rows.length * ROW_HEIGHT + PAD} label={label} />;
}
