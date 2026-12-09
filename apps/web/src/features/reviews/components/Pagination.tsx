"use client";

import { Button } from "@/shared/ui";
import { useReviews } from "../hooks/ReviewsContext";
import styles from "../reviews.module.css";

type PaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
};

export default function Pagination({ page, pageSize, total, onChange }: PaginationProps) {
  const { t } = useReviews();
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className={styles.pagination}>
      <Button variant="ghost" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {t.common.prev}
      </Button>
      <span>
        {t.common.pageOf} {page} / {pageCount} · {total} {t.common.totalItems}
      </span>
      <Button variant="ghost" disabled={page >= pageCount} onClick={() => onChange(page + 1)}>
        {t.common.next}
      </Button>
    </div>
  );
}
