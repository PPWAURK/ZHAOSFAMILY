"use client";

import { useMemo } from "react";

import { ROW_HEIGHT } from "./BarList";
import EChart, { clip, AXIS_LINE, FONT_MONO, FONT_SERIF, TOOLTIP, escapeHtml } from "./EChart";

export type DivergingItem = { key: string; label: string; value: number; display: string };

type DivergingBarsProps = {
  items: DivergingItem[];
  label: string;
};

const PAD = 12;

/** Bars grow right (good) or left (bad) from a shared zero axis. */
export default function DivergingBars({ items, label }: DivergingBarsProps) {
  const option = useMemo(() => {
    const extent = Math.max(1, ...items.map((item) => Math.abs(item.value)));
    return {
      grid: { left: 8, right: 48, top: 8, bottom: 4, containLabel: true },
      tooltip: {
        ...TOOLTIP,
        trigger: "item",
        formatter: (params: { dataIndex: number }) => {
          const item = items[params.dataIndex];
          return item ? `<b>${escapeHtml(item.label)}</b><br/>${escapeHtml(item.display)}` : "";
        },
      },
      xAxis: { type: "value", min: -extent, max: extent, show: false },
      yAxis: {
        type: "category",
        inverse: true,
        data: items.map((item) => item.label),
        axisLine: { lineStyle: { color: AXIS_LINE } },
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
          data: items.map((item) => ({
            value: item.value,
            itemStyle: {
              color: item.value >= 0 ? "#2f8a4e" : "#c11616",
              borderRadius: item.value >= 0 ? [0, 2, 2, 0] : [2, 0, 0, 2],
            },
          })),
          label: {
            show: true,
            position: "right",
            fontFamily: FONT_MONO,
            fontSize: 11,
            color: "#0a0a0a",
            formatter: (params: { dataIndex: number }) => items[params.dataIndex]?.display ?? "",
          },
        },
      ],
    };
  }, [items]);

  return <EChart option={option} height={items.length * ROW_HEIGHT + PAD} label={label} />;
}
