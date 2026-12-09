"use client";

import { useMemo } from "react";

import { useRouter } from "next/navigation";

import EChart, { clip, AXIS_LABEL, FONT_MONO, FONT_SERIF, TOOLTIP, escapeHtml } from "./EChart";

export type HeatmapCell = { value: number | null; text: string; tooltip?: string };

type HeatmapProps = {
  /** `href` makes the row label a link. */
  rows: { key: string; label: string; href?: string }[];
  cols: { key: string; label: string }[];
  /** cells[row][col]. */
  cells: HeatmapCell[][];
  /** Background for a value, e.g. a threshold tint or a red ramp. */
  colorFor: (value: number) => string;
  /** Hide the per-cell text (dense matrices such as weekday × hour). */
  compact?: boolean;
  label: string;
};

type CustomApi = {
  coord: (value: [number, number]) => [number, number];
  size: (value: [number, number]) => [number, number];
};

const ROW_HEIGHT = 30;
const COMPACT_ROW_HEIGHT = 26;
const HEAD = 30;

export default function Heatmap({
  rows,
  cols,
  cells,
  colorFor,
  compact = false,
  label,
}: HeatmapProps) {
  const router = useRouter();
  const option = useMemo(() => {
    const data: { value: [number, number, number]; color: string; text: string }[] = [];
    rows.forEach((_, r) =>
      cols.forEach((_, c) => {
        const cell = cells[r]?.[c];
        if (!cell || cell.value === null) return;
        data.push({ value: [c, r, cell.value], color: colorFor(cell.value), text: cell.text });
      }),
    );
    return {
      grid: { left: 8, right: 8, top: HEAD, bottom: 4, containLabel: true },
      tooltip: {
        ...TOOLTIP,
        trigger: "item",
        formatter: (params: { value: [number, number, number] }) => {
          const [c, r] = params.value;
          const cell = cells[r]?.[c];
          return `<b>${escapeHtml(rows[r]?.label ?? "")}</b> · ${escapeHtml(cols[c]?.label ?? "")}<br/>${escapeHtml(cell?.tooltip ?? cell?.text ?? "")}`;
        },
      },
      xAxis: {
        type: "category",
        position: "top",
        data: cols.map((col) => col.label),
        splitArea: { show: false },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { ...AXIS_LABEL, interval: 0, hideOverlap: true },
      },
      yAxis: {
        type: "category",
        inverse: true,
        data: rows.map((row) => row.label),
        triggerEvent: rows.some((row) => row.href),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          fontFamily: FONT_SERIF,
          fontSize: 12,
          color: "#0a0a0a",
          formatter: (value: string) => clip(value),
          interval: 0,
        },
      },
      series: [
        {
          type: "custom",
          data: data.map((entry) => entry.value),
          renderItem: (params: { dataIndex: number }, api: CustomApi) => {
            const entry = data[params.dataIndex];
            if (!entry) return null;
            const [c, r] = entry.value;
            const [x, y] = api.coord([c, r]);
            const [w, h] = api.size([1, 1]);
            const gap = compact ? 1 : 2;
            const children: unknown[] = [
              {
                type: "rect",
                shape: {
                  x: x - w / 2 + gap,
                  y: y - h / 2 + gap,
                  width: w - gap * 2,
                  height: h - gap * 2,
                  r: compact ? 1 : 3,
                },
                style: { fill: entry.color },
              },
            ];
            if (!compact) {
              children.push({
                type: "text",
                style: {
                  text: entry.text,
                  x,
                  y,
                  fill: "#0a0a0a",
                  font: `10px ${FONT_MONO}`,
                  textAlign: "center",
                  textVerticalAlign: "middle",
                },
              });
            }
            return { type: "group", children };
          },
        },
      ],
    };
  }, [rows, cols, cells, colorFor, compact]);

  const onAxisLabelClick = (value: string): void => {
    const href = rows.find((row) => clip(row.label) === value)?.href;
    if (href) router.push(href);
  };

  const rowHeight = compact ? COMPACT_ROW_HEIGHT : ROW_HEIGHT;
  return (
    <EChart
      option={option}
      height={rows.length * rowHeight + HEAD + 8}
      label={label}
      onAxisLabelClick={onAxisLabelClick}
    />
  );
}
