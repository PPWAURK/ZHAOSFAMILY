"use client";

import { useMemo } from "react";

import EChart, { AXIS_LABEL, AXIS_LINE, GRID_LINE, TOOLTIP, escapeHtml } from "./EChart";
import { formatCompact } from "./scale";

export type LineSeries = {
  key: string;
  name: string;
  color: string;
  values: (number | null)[];
  width?: number;
  dashed?: boolean;
  muted?: boolean;
};

export type ChartMarker = { index: number; label: string };

type LineChartProps = {
  labels: string[];
  series: LineSeries[];
  height?: number;
  formatValue?: (value: number) => string;
  /** Fix the y range instead of fitting the data. */
  yDomain?: readonly [number, number];
  /** Fit the y axis to the data instead of starting at zero (cumulative counts). */
  fit?: boolean;
  /** Logarithmic y axis; values <= 0 are left as gaps. */
  logScale?: boolean;
  refLine?: { value: number; label: string };
  markers?: ChartMarker[];
  label: string;
};

export default function LineChart({
  labels,
  series,
  height = 260,
  formatValue = formatCompact,
  yDomain,
  fit = false,
  logScale = false,
  refLine,
  markers = [],
  label,
}: LineChartProps) {
  const option = useMemo(
    () => ({
      grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
      tooltip: {
        ...TOOLTIP,
        trigger: "axis",
        axisPointer: { type: "line", lineStyle: { color: AXIS_LINE } },
        valueFormatter: (value: unknown) => (typeof value === "number" ? formatValue(value) : "—"),
      },
      xAxis: {
        type: "category",
        data: labels,
        boundaryGap: false,
        axisLine: { lineStyle: { color: AXIS_LINE } },
        axisTick: { show: false },
        axisLabel: { ...AXIS_LABEL, hideOverlap: true },
      },
      yAxis: {
        type: logScale ? "log" : "value",
        logBase: 10,
        scale: fit,
        min: yDomain?.[0],
        max: yDomain?.[1],
        splitLine: { lineStyle: { color: GRID_LINE } },
        axisLabel: { ...AXIS_LABEL, formatter: (value: number) => formatValue(value) },
      },
      series: series.map((item, index) => ({
        id: item.key,
        name: item.name,
        type: "line",
        smooth: false,
        showSymbol: true,
        symbol: "circle",
        symbolSize: 5,
        connectNulls: false,
        data: logScale
          ? item.values.map((value) => (value !== null && value > 0 ? value : null))
          : item.values,
        lineStyle: {
          width: item.width ?? 2,
          color: item.color,
          type: item.dashed ? "dashed" : "solid",
          opacity: item.muted ? 0.35 : 1,
        },
        itemStyle: { color: item.color },
        areaStyle: series.length === 1 ? { color: item.color, opacity: 0.12 } : undefined,
        emphasis: { focus: "series", lineStyle: { width: (item.width ?? 2) + 1 } },
        blur: { lineStyle: { opacity: 0.15 }, itemStyle: { opacity: 0.15 } },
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
                          },
                        },
                      ]
                    : []),
                  ...markers.map((marker) => ({
                    xAxis: marker.index,
                    lineStyle: { color: "rgba(10,10,10,0.5)", type: "dotted" },
                    label: { show: false },
                    name: marker.label,
                  })),
                ],
              }
            : undefined,
      })),
    }),
    [labels, series, formatValue, yDomain, fit, logScale, refLine, markers],
  );

  return <EChart option={option} height={height} label={label} />;
}
