"use client";

import { useEffect, useRef } from "react";

import { BarChart, CustomChart, LineChart, PieChart, ScatterChart } from "echarts/charts";
import {
  DataZoomComponent,
  GraphicComponent,
  GridComponent,
  MarkLineComponent,
  TooltipComponent,
} from "echarts/components";
import { init, use, type EChartsCoreOption, type EChartsType } from "echarts/core";
import { SVGRenderer } from "echarts/renderers";

use([
  BarChart,
  LineChart,
  PieChart,
  CustomChart,
  ScatterChart,
  GridComponent,
  GraphicComponent,
  TooltipComponent,
  MarkLineComponent,
  DataZoomComponent,
  SVGRenderer,
]);

export const FONT_SERIF = "'Poppins', 'Noto Serif', 'Songti SC', serif";
export const FONT_MONO = "'JetBrains Mono', ui-monospace, monospace";
export const INK = "#0a0a0a";
export const GRID_LINE = "rgba(10,10,10,0.08)";
export const AXIS_LINE = "rgba(10,10,10,0.25)";

export const AXIS_LABEL = {
  fontFamily: FONT_MONO,
  fontSize: 10,
  color: "rgba(10,10,10,0.6)",
} as const;

export const TOOLTIP = {
  backgroundColor: "#ffffff",
  borderColor: "rgba(10,10,10,0.15)",
  borderWidth: 1,
  padding: [8, 12],
  textStyle: { fontFamily: FONT_SERIF, fontSize: 12, color: INK },
  extraCssText: "box-shadow:0 8px 24px rgba(0,0,0,0.12);border-radius:2px;",
  confine: true,
} as const;

export const AXIS_NAME_MAX = 18;

/** SVG axis labels ignore `overflow: truncate`, so shorten long names ourselves. */
export function clip(text: string, max = AXIS_NAME_MAX): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

type EChartProps = {
  option: EChartsCoreOption;
  /** Called with the clicked axis label text (needs `triggerEvent: true` on that axis). */
  onAxisLabelClick?: (value: string) => void;
  height: number;
  label: string;
  /** Fixed pixel width (sparklines); otherwise fills the container. */
  width?: number;
};

/** Thin lifecycle wrapper: init once, setOption on change, resize with the container, dispose on unmount. */
export default function EChart({ option, height, label, width, onAxisLabelClick }: EChartProps) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<EChartsType | null>(null);
  const clickRef = useRef(onAxisLabelClick);
  clickRef.current = onAxisLabelClick;

  useEffect(() => {
    const element = host.current;
    if (!element) return undefined;
    const instance = init(element, undefined, { renderer: "svg", width, height });
    chart.current = instance;
    instance.on("click", (params) => {
      const { componentType, value } = params as { componentType?: string; value?: unknown };
      if ((componentType === "yAxis" || componentType === "xAxis") && typeof value === "string") {
        clickRef.current?.(value);
      }
    });
    const observer = new ResizeObserver(() => instance.resize({ width, height }));
    observer.observe(element);
    return () => {
      observer.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, [height, width]);

  useEffect(() => {
    chart.current?.setOption(
      {
        animationDuration: 700,
        animationEasing: "cubicOut",
        textStyle: { fontFamily: FONT_SERIF },
        ...option,
      },
      true,
    );
  }, [option, height, width]);

  return (
    <div
      ref={host}
      role="img"
      aria-label={label}
      style={{ width: width ?? "100%", height, maxWidth: "100%" }}
    />
  );
}
