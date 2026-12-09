"use client";

import { useMemo } from "react";

import EChart, { FONT_MONO, FONT_SERIF, TOOLTIP, escapeHtml } from "./EChart";

type DonutSlice = { key: string; name: string; value: number; color: string };

type DonutProps = {
  slices: DonutSlice[];
  size?: number;
  centerValue: string;
  centerLabel: string;
  label: string;
};

export default function Donut({ slices, size = 180, centerValue, centerLabel, label }: DonutProps) {
  const option = useMemo(
    () => ({
      tooltip: {
        ...TOOLTIP,
        trigger: "item",
        formatter: (params: { name: string; value: number; percent: number }) =>
          `<b>${escapeHtml(params.name)}</b><br/>${params.value} · ${params.percent}%`,
      },
      graphic: [
        {
          type: "text",
          left: "center",
          top: "42%",
          style: {
            text: centerValue,
            font: `700 24px ${FONT_SERIF}`,
            fill: "#0a0a0a",
            textAlign: "center",
          },
        },
        {
          type: "text",
          left: "center",
          top: "56%",
          style: {
            text: centerLabel,
            font: `10px ${FONT_MONO}`,
            fill: "rgba(10,10,10,0.6)",
            textAlign: "center",
          },
        },
      ],
      series: [
        {
          type: "pie",
          radius: ["60%", "86%"],
          padAngle: 2,
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 4 },
          label: { show: false },
          emphasis: { scaleSize: 6 },
          data: slices
            .filter((slice) => slice.value > 0)
            .map((slice) => ({
              name: slice.name,
              value: slice.value,
              itemStyle: { color: slice.color },
            })),
        },
      ],
    }),
    [slices, centerValue, centerLabel],
  );

  return <EChart option={option} height={size} width={size} label={label} />;
}
