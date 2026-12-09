"use client";

import { useMemo } from "react";

import EChart, { AXIS_LABEL, AXIS_LINE, GRID_LINE, TOOLTIP, escapeHtml } from "./EChart";
import type { ChartMarker } from "./LineChart";
import { formatCompact } from "./scale";

export type ColumnSeries = { key: string; name: string; color: string; values: number[] };

type ColumnChartProps = {
  labels: string[];
  /** Stacked bottom → top in the given order. */
  series: ColumnSeries[];
  height?: number;
  refLine?: { value: number; label: string };
  markers?: ChartMarker[];
  formatValue?: (value: number) => string;
  label: string;
};

const ZOOM_THRESHOLD = 45;

export default function ColumnChart({
  labels,
  series,
  height = 220,
  refLine,
  markers = [],
  formatValue = formatCompact,
  label,
}: ColumnChartProps) {
  const option = useMemo(
    () => ({
      grid: {
        left: 8,
        right: 12,
        top: 16,
        bottom: labels.length > ZOOM_THRESHOLD ? 30 : 8,
        containLabel: true,
      },
      tooltip: {
        ...TOOLTIP,
        trigger: "axis",
        axisPointer: { type: "shadow", shadowStyle: { color: "rgba(10,10,10,0.05)" } },
        valueFormatter: (value: unknown) => (typeof value === "number" ? formatValue(value) : "—"),
      },
      dataZoom: labels.length > ZOOM_THRESHOLD ? [{ type: "inside" }] : undefined,
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: AXIS_LINE } },
        axisTick: { show: false },
        axisLabel: { ...AXIS_LABEL, hideOverlap: true },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: GRID_LINE } },
        axisLabel: { ...AXIS_LABEL, formatter: (value: number) => formatValue(value) },
      },
      series: series.map((item, index) => ({
        id: item.key,
        name: item.name,
        type: "bar",
        stack: "total",
        barMaxWidth: 36,
        data: item.values,
        itemStyle: {
          color: item.color,
          borderRadius: index === series.length - 1 ? [2, 2, 0, 0] : 0,
        },
        emphasis: { focus: "series" },
        markLine:
          index === 0 && (refLine || markers.length)
            ? {
                symbol: "none",
                animation: false,
                data: [
                  ...(refLine
                    ? [
                        {
                          yAxis: refLine.value,
                          lineStyle: { color: "#c11616", type: "dashed" },
                          label: {
                            formatter: escapeHtml(refLine.label),
                            color: "#c11616",
                            fontFamily: "monospace",
                            fontSize: 10,
                            position: "insideEndTop",
                          },
                        },
                      ]
                    : []),
                  ...markers.map((marker) => ({
                    xAxis: marker.index,
                    name: marker.label,
                    lineStyle: { color: "rgba(10,10,10,0.55)", type: "dotted" },
                    label: { show: false },
                  })),
                ],
              }
            : undefined,
      })),
    }),
    [labels, series, formatValue, refLine, markers],
  );

  return <EChart option={option} height={height} label={label} />;
}
