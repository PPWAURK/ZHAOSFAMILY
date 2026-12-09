"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { googleReviewsQueryKeys } from "@zhao/api";
import type { GoogleAiReportDetail, GoogleAiReportStatus } from "@zhao/types";

import { Button } from "@/shared/ui";
import { useReviewsToast } from "../hooks/useReviewsToast";

import { useReviews } from "../hooks/ReviewsContext";
import { googleReviewsApi } from "../services/reviewsApi";
import styles from "../reviews.module.css";
import { errorMessage, formatDateTime, formatText, prettyJsonOrText } from "../utils/format";
import QueryState from "./QueryState";

type ReportDetailProps = {
  reportId: number;
  onBack: () => void;
};

type ReportAction = { status: GoogleAiReportStatus; label: string };

function ReportSection({ title, value }: { title: string; value: string | null }) {
  return (
    <section className={styles.reportSection}>
      <h3>{title}</h3>
      <pre className={styles.pre}>{prettyJsonOrText(value)}</pre>
    </section>
  );
}

function resolveActions(
  report: GoogleAiReportDetail,
  labels: Record<string, string>,
): ReportAction[] {
  if (report.status === "REVIEW") {
    return [
      { status: "APPROVED", label: labels.approve },
      { status: "REJECTED", label: labels.reject },
    ];
  }
  return [{ status: "REVIEW", label: labels.backToReview }];
}

export default function ReportDetail({ reportId, onBack }: ReportDetailProps) {
  const { t, access } = useReviews();
  const r = t.reports;
  const toast = useReviewsToast();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: googleReviewsQueryKeys.report(reportId),
    queryFn: () => googleReviewsApi.getReport(reportId),
  });

  const review = useMutation({
    mutationFn: (status: GoogleAiReportStatus) =>
      googleReviewsApi.reviewReport(reportId, { status }),
    onSuccess: (updated) => {
      queryClient.setQueryData(googleReviewsQueryKeys.report(reportId), updated);
      void queryClient.invalidateQueries({ queryKey: ["google-reviews", "reports"] });
      toast.success(r.reviewed);
    },
    onError: (error) => toast.error(errorMessage(error, t.common.saveError)),
  });

  const report = query.data;

  return (
    <div>
      <Button variant="ghost" onClick={onBack}>
        ← {r.backToList}
      </Button>
      <QueryState isLoading={query.isLoading} isError={query.isError} isEmpty={!report}>
        {report ? (
          <>
            <h2 className={styles.sectionTitle}>
              {report.storeName ?? report.storeId} · {report.month}
            </h2>
            <p className={styles.hint}>
              {t.reportStatuses[report.status]} · {r.confidence}: {formatText(report.confidence)} ·{" "}
              {r.reviewedBy}: {report.reviewedBy?.name ?? "—"} · {r.updated}:{" "}
              {formatDateTime(report.updatedAt)}
            </p>
            {access.canManage ? (
              <div className={styles.actions}>
                {resolveActions(report, r).map((action) => (
                  <Button
                    variant={action.status === "REJECTED" ? "ghost" : "primary"}
                    key={action.status}
                    type="button"
                    disabled={review.isPending}
                    onClick={() => review.mutate(action.status)}
                  >
                    {action.label}
                  </Button>
                ))}
              </div>
            ) : null}
            <ReportSection title={r.recap} value={report.recap} />
            <ReportSection title={r.summary} value={report.summary} />
            <ReportSection title={r.positiveTopics} value={report.positiveTopics} />
            <ReportSection title={r.negativeTopics} value={report.negativeTopics} />
            <ReportSection title={r.verifiedFacts} value={report.verifiedFacts} />
            <ReportSection title={r.hypotheses} value={report.hypotheses} />
            <ReportSection title={r.evidenceRefs} value={report.evidenceRefs} />
            <ReportSection title={r.recommendations} value={report.recommendations} />
            <ReportSection title={r.negativeReviews} value={report.negativeReviews} />
          </>
        ) : null}
      </QueryState>
    </div>
  );
}
