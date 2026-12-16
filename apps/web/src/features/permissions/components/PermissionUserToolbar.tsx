"use client";

import { Select, TextField } from "@/shared/ui";
import type { UiOption } from "@/shared/ui";
import type { PermissionUserFilters } from "@/features/permissions/utils/permissionUserFilters";
import { hasActivePermissionUserFilters } from "@/features/permissions/utils/permissionUserFilters";

import styles from "./permission-user-toolbar.module.css";

export type PermissionUserToolbarCopy = {
  searchLabel: string;
  searchPlaceholder: string;
  storeLabel: string;
  jobRoleLabel: string;
  roleLabel: string;
  statusLabel: string;
  clear: string;
  /** Template with {shown} and {total} placeholders. */
  resultCount: string;
};

export type PermissionUserFilterChoices = {
  stores: UiOption[];
  jobRoles: UiOption[];
  roles: UiOption[];
  statuses: UiOption[];
};

type PermissionUserToolbarProps = {
  copy: PermissionUserToolbarCopy;
  choices: PermissionUserFilterChoices;
  filters: PermissionUserFilters;
  shownCount: number;
  totalCount: number;
  onFiltersChange: (next: PermissionUserFilters) => void;
  onClear: () => void;
};

type SelectFilterKey = "storeKey" | "jobRole" | "role" | "status";

function formatResultCount(template: string, shown: number, total: number): string {
  return template.replace("{shown}", String(shown)).replace("{total}", String(total));
}

export default function PermissionUserToolbar({
  copy,
  choices,
  filters,
  shownCount,
  totalCount,
  onFiltersChange,
  onClear,
}: PermissionUserToolbarProps) {
  const isFiltered = hasActivePermissionUserFilters(filters);
  const selects: { key: SelectFilterKey; label: string; options: UiOption[] }[] = [
    { key: "storeKey", label: copy.storeLabel, options: choices.stores },
    { key: "jobRole", label: copy.jobRoleLabel, options: choices.jobRoles },
    { key: "role", label: copy.roleLabel, options: choices.roles },
    { key: "status", label: copy.statusLabel, options: choices.statuses },
  ];

  return (
    <div className={styles.toolbar} role="search">
      <div className={styles.controls}>
        <label className={styles.searchField}>
          <span className={styles.fieldLabel}>{copy.searchLabel}</span>
          <TextField
            type="search"
            value={filters.query}
            placeholder={copy.searchPlaceholder}
            autoComplete="off"
            onChange={(event) => onFiltersChange({ ...filters, query: event.target.value })}
          />
        </label>
        {selects.map((select) => (
          <div key={select.key} className={styles.selectField}>
            <span className={styles.fieldLabel}>{select.label}</span>
            <Select
              aria-label={select.label}
              options={select.options}
              value={filters[select.key]}
              onChange={(value) => onFiltersChange({ ...filters, [select.key]: value })}
            />
          </div>
        ))}
      </div>
      <div className={styles.summary}>
        <span className={styles.resultCount} aria-live="polite">
          {formatResultCount(copy.resultCount, shownCount, totalCount)}
        </span>
        <button
          type="button"
          className={styles.clearButton}
          disabled={!isFiltered}
          onClick={onClear}
        >
          {copy.clear}
        </button>
      </div>
    </div>
  );
}
