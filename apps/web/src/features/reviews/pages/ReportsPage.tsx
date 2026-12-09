"use client";

import { useState } from "react";

import { useQuery } from "@tanstack/react-query";
import { googleReviewsQueryKeys } from "@zhao/api";
import type { GoogleAiReportStatus, ListGoogleAiReportsQuery } from "@zhao/types";

import { Button, Field, Select } from "@/shared/ui";
import QueryState from "../components/QueryState";
import ReportDetail from "../components/ReportDetail";
import ReviewsFrame from "../components/ReviewsFrame";
import StoreSelect from "../components/StoreSelect";
import { REPORT_STATUSES } from "../constants/reviews-constants";
import { useReviews } from "../hooks/ReviewsContext";
import { useMonthSelection } from "../hooks/useMonthSelection";
import { googleReviewsApi } from "../services/reviewsApi";
import styles from "../reviews.module.css";
import { formatDateTime, formatText } from "../utils/format";

function ReportsContent() {
  const { t, storeName } = useReviews();
  const { months } = useMonthSelection();
  const [month, setMonth] = useState("");
  const [storeId, setStoreId] = useState("");
  const [status, setStatus] = useState<GoogleAiReportStatus | "">("");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const params: ListGoogleAiReportsQuery = {
    month: month || undefined,
    storeId: storeId || undefined,
    status: status || undefined,
  };
  const query = useQuery({
    queryKey: googleReviewsQueryKeys.reports(params),
    queryFn: () => googleReviewsApi.listReports(params),
  });

  if (selectedId !== null) {
    return <ReportDetail reportId={selectedId} onBack={() => setSelectedId(null)} />;
  }

  const items = query.data ?? [];

  return (
    <>
      <div className={styles.filters}>
        <Field label={t.common.month}>
          <Select
            value={month}
            onChange={setMonth}
            options={[
              { value: "", label: t.common.all },
              ...months.map((value) => ({ value, label: value })),
            ]}
          />
        </Field>
        <StoreSelect allowAll value={storeId} onChange={setStoreId} />
        <Field label={t.reports.status}>
          <Select
            value={status}
            onChange={(value) => setStatus(value as GoogleAiReportStatus | "")}
            options={[
              { value: "", label: t.common.all },
              ...REPORT_STATUSES.map((value) => ({ value, label: t.reportStatuses[value] })),
            ]}
          />
        </Field>
      </div>
      <QueryState isLoading={query.isLoading} isError={query.isError} isEmpty={items.length === 0}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{t.common.month}</th>
                <th>{t.common.store}</th>
                <th>{t.reports.status}</th>
                <th>{t.reports.confidence}</th>
                <th>{t.reports.reviewedBy}</th>
                <th>{t.reports.updated}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((report) => (
                <tr key={report.id}>
                  <td>{report.month}</td>
                  <td className={styles.strong}>{report.storeName ?? storeName(report.storeId)}</td>
                  <td>
                    <span className={`${styles.badge} ${styles[`status${report.status}`]}`}>
                      {t.reportStatuses[report.status]}
                    </span>
                  </td>
                  <td>{formatText(report.confidence)}</td>
                  <td>{report.reviewedBy?.name ?? "—"}</td>
                  <td>{formatDateTime(report.updatedAt)}</td>
                  <td>
                    <Button variant="ghost" onClick={() => setSelectedId(report.id)}>
                      {t.reports.open}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
    </>
  );
}

export default function ReportsPage() {
  return (
    <ReviewsFrame tab="reports">
      <ReportsContent />
    </ReviewsFrame>
  );
}
