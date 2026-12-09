"use client";

import { useMemo } from "react";

import EChart, { AXIS_LABEL, AXIS_LINE, FONT_MONO, GRID_LINE, TOOLTIP, escapeHtml } from "./EChart";

export type BubblePoint = {
  key: string;
  label: string;
  x: number;
  y: number;
  /** Bubble area is proportional to this. */
  size: number;
  color: string;
  detail: string;
};

type BubbleProps = {
  points: BubblePoint[];
  xLabel: string;
  yLabel: string;
  formatX?: (value: number) => string;
  formatY?: (value: number) => string;
  height?: number;
  label: string;
};

const MAX_DIAMETER = 34;
const MIN_DIAMETER = 12;
const X_STEP = 0.1;
/** Horizontal spacing between bubbles that share the same (rounded) rating. */
const JITTER_STEP = 0.022;

/** Spreads bubbles with identical x so they stay individually visible. */
function spreadX(points: BubblePoint[]): number[] {
  const groups = new Map<string, number[]>();
  points.forEach((point, index) => {
    const key = point.x.toFixed(2);
    groups.set(key, [...(groups.get(key) ?? []), index]);
  });
  const result = points.map((point) => point.x);
  groups.forEach((indexes) => {
    indexes.forEach((pointIndex, order) => {
      result[pointIndex] = points[pointIndex].x + (order - (indexes.length - 1) / 2) * JITTER_STEP;
    });
  });
  return result;
}

export default function Bubble({
  points,
  xLabel,
  yLabel,
  formatX = (value) => value.toFixed(1),
  formatY = (value) => String(value),
  height = 320,
  label,
}: BubbleProps) {
  const option = useMemo(() => {
    const xs = points.map((point) => point.x);
    const spread = spreadX(points);
    const xMin = Math.floor((Math.min(...xs) - 0.05) / X_STEP) * X_STEP;
    const xMax = Math.ceil((Math.max(...xs) + 0.05) / X_STEP) * X_STEP;
    const maxSize = Math.max(1, ...points.map((point) => point.size));
    return {
      grid: { left: 8, right: 24, top: 24, bottom: 34, containLabel: true },
      tooltip: {
        ...TOOLTIP,
        trigger: "item",
        formatter: (params: { dataIndex: number }) => {
          const point = points[params.dataIndex];
          return point ? `<b>${escapeHtml(point.label)}</b><br/>${escapeHtml(point.detail)}` : "";
        },
      },
      xAxis: {
        type: "value",
        name: xLabel,
        nameLocation: "middle",
        nameGap: 28,
        nameTextStyle: { fontFamily: FONT_MONO, fontSize: 10, color: "rgba(10,10,10,0.6)" },
        min: xMin,
        max: xMax,
        interval: X_STEP,
        splitLine: { show: false },
        axisLine: { lineStyle: { color: AXIS_LINE } },
        axisLabel: { ...AXIS_LABEL, formatter: (value: number) => formatX(value) },
      },
      yAxis: {
        type: "value",
        name: yLabel,
        nameTextStyle: {
          fontFamily: FONT_MONO,
          fontSize: 10,
          color: "rgba(10,10,10,0.6)",
          align: "left",
        },
        min: 0,
        splitLine: { lineStyle: { color: GRID_LINE } },
        axisLabel: { ...AXIS_LABEL, formatter: (value: number) => formatY(value) },
      },
      series: [
        {
          type: "scatter",
          data: points.map((point) => ({
            value: [spread[points.indexOf(point)], point.y],
            symbolSize:
              MIN_DIAMETER + Math.sqrt(point.size / maxSize) * (MAX_DIAMETER - MIN_DIAMETER),
            itemStyle: {
              color: point.color,
              opacity: 0.35,
              borderColor: point.color,
              borderWidth: 1.5,
            },
            label: {
              show: true,
              formatter: point.label,
              fontFamily: FONT_MONO,
              fontSize: 10,
              color: "#0a0a0a",
            },
          })),
          labelLayout: { hideOverlap: true },
          emphasis: { scale: 1.15, itemStyle: { opacity: 0.6 } },
        },
      ],
    };
  }, [points, xLabel, yLabel, formatX, formatY]);

  return <EChart option={option} height={height} label={label} />;
}
