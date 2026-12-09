"use client";

import { useMemo } from "react";

import EChart, { clip, FONT_MONO, FONT_SERIF, GRID_LINE, TOOLTIP, escapeHtml } from "./EChart";

export type BarListItem = {
  key: string;
  label: string;
  value: number;
  display: string;
  /** Optional second text printed after the value on the bar end (e.g. a delta). */
  trailing?: string;
  color?: string;
  sub?: string;
};

type BarListProps = {
  items: BarListItem[];
  /** Scale maximum; defaults to the largest value. */
  max?: number;
  marker?: { value: number; label: string };
  /** Pixels reserved right of the bars for the value text. */
  valueWidth?: number;
  label: string;
};

export const ROW_HEIGHT = 28;
const PAD = 12;

/** Ranked horizontal bars with the value printed at the bar end and an optional threshold marker. */
export default function BarList({ items, max, marker, valueWidth = 56, label }: BarListProps) {
  const option = useMemo(() => {
    const top = Math.max(max ?? 0, ...items.map((item) => item.value), marker?.value ?? 0, 1);
    return {
      grid: { left: 8, right: valueWidth, top: 8, bottom: 4, containLabel: true },
      tooltip: {
        ...TOOLTIP,
        trigger: "item",
        formatter: (params: { dataIndex: number }) => {
          const item = items[params.dataIndex];
          return item
            ? `<b>${escapeHtml(item.label)}</b><br/>${escapeHtml(item.display)}${item.sub ? ` · ${escapeHtml(item.sub)}` : ""}`
            : "";
        },
      },
      xAxis: { type: "value", max: top * 1.0, show: false },
      yAxis: {
        type: "category",
        inverse: true,
        data: items.map((item) => item.label),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          fontFamily: FONT_SERIF,
          fontSize: 12,
          color: "#0a0a0a",
          formatter: (value: string) => clip(value),
        },
      },
      series: [
        {
          type: "bar",
          barWidth: 12,
          showBackground: true,
          backgroundStyle: { color: GRID_LINE, borderRadius: 2 },
          data: items.map((item) => ({
            value: item.value,
            itemStyle: { color: item.color ?? "#c11616", borderRadius: 2 },
          })),
          label: {
            show: true,
            position: "right",
            fontFamily: FONT_MONO,
            fontSize: 11,
            color: "#0a0a0a",
            formatter: (params: { dataIndex: number }) => {
              const item = items[params.dataIndex];
              return item ? [item.display, item.trailing].filter(Boolean).join("  ") : "";
            },
          },
          markLine: marker
            ? {
                symbol: "none",
                silent: true,
                animation: false,
                label: { show: false },
                lineStyle: { color: "#0a0a0a", type: "solid", width: 1.5 },
                data: [{ xAxis: marker.value }],
              }
            : undefined,
        },
      ],
    };
  }, [items, max, marker]);

  return <EChart option={option} height={items.length * ROW_HEIGHT + PAD} label={label} />;
}
