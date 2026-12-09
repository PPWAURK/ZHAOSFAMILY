"use client";

import { useMemo } from "react";

import EChart from "./EChart";

type SparklineProps = {
  values: (number | null)[];
  width?: number;
  height?: number;
  color?: string;
  fill?: boolean;
  label: string;
};

/** Tiny trend line with an end dot; gaps (null) break the line. */
export default function Sparkline({
  values,
  width = 96,
  height = 28,
  color = "#c11616",
  fill = false,
  label,
}: SparklineProps) {
  const option = useMemo(() => {
    const lastIndex = values.map((value) => value !== null).lastIndexOf(true);
    return {
      animation: false,
      grid: { left: 3, right: 4, top: 3, bottom: 3 },
      xAxis: {
        type: "category",
        show: false,
        boundaryGap: false,
        data: values.map((_, index) => index),
      },
      yAxis: { type: "value", show: false, scale: true },
      series: [
        {
          type: "line",
          data: values.map((value, index) =>
            index === lastIndex ? { value, symbol: "circle", symbolSize: 5 } : value,
          ),
          showSymbol: false,
          smooth: 0.2,
          lineStyle: { width: 1.5, color },
          itemStyle: { color },
          areaStyle: fill ? { color, opacity: 0.12 } : undefined,
        },
      ],
    };
  }, [values, color, fill]);

  if (values.filter((value) => value !== null).length < 2) {
    return <svg width={width} height={height} role="img" aria-label={label} />;
  }
  return <EChart option={option} height={height} width={width} label={label} />;
}
