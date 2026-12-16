"use client";

import styles from "./permission-user-toolbar.module.css";

export type PermissionPaginationCopy = {
  label: string;
  prev: string;
  next: string;
};

type PermissionPaginationProps = {
  copy: PermissionPaginationCopy;
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
};

export default function PermissionPagination({
  copy,
  page,
  pageCount,
  onPageChange,
}: PermissionPaginationProps) {
  if (pageCount <= 1) {
    return null;
  }

  return (
    <nav className={styles.pagination} aria-label={copy.label}>
      <button
        type="button"
        className={styles.pageButton}
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        {copy.prev}
      </button>
      <span className={styles.pageInfo}>
        {page} / {pageCount}
      </span>
      <button
        type="button"
        className={styles.pageButton}
        disabled={page >= pageCount}
        onClick={() => onPageChange(page + 1)}
      >
        {copy.next}
      </button>
    </nav>
  );
}
