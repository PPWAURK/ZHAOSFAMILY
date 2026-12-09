"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { googleReviewsQueryKeys } from "@zhao/api";
import type { GoogleMonthlyMetricItem } from "@zhao/types";

import { useReviewsToast } from "../hooks/useReviewsToast";

import AnomalyEditor from "../components/AnomalyEditor";
import MetricsCharts from "../components/MetricsCharts";
import MetricsTable from "../components/MetricsTable";
import MonthSelect from "../components/MonthSelect";
import QueryState from "../components/QueryState";
import ReviewsFrame from "../components/ReviewsFrame";
import SectionHeading from "../components/SectionHeading";
import { useReviews } from "../hooks/ReviewsContext";
import { useMonthSelection } from "../hooks/useMonthSelection";
import { googleReviewsApi } from "../services/reviewsApi";
import styles from "../reviews.module.css";
import { errorMessage } from "../utils/format";

type SaveVariables = { id: number; anomalyNote: string | null };

function MetricsContent() {
  const { t, access } = useReviews();
  const toast = useReviewsToast();
  const queryClient = useQueryClient();
  const { months, month, setMonth } = useMonthSelection();

  const listKey = googleReviewsQueryKeys.metrics(month);
  const query = useQuery({
    queryKey: listKey,
    queryFn: () => googleReviewsApi.listMetrics(month),
    enabled: month !== undefined,
  });

  const save = useMutation({
    mutationFn: ({ id, anomalyNote }: SaveVariables) =>
      googleReviewsApi.updateMetric(id, { anomalyNote }),
    onSuccess: (updated) => {
      queryClient.setQueryData<GoogleMonthlyMetricItem[]>(listKey, (current) =>
        current?.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.success(t.common.saved);
    },
    onError: (error) => toast.error(errorMessage(error, t.common.saveError)),
  });

  const items = query.data ?? [];

  return (
    <>
      <div className={styles.toolbar}>
        <MonthSelect months={months} value={month} onChange={setMonth} />
        {access.canManage ? null : <p className={styles.hint}>{t.metrics.anomalyHint}</p>}
      </div>
      <QueryState
        isLoading={query.isLoading || month === undefined}
        isError={query.isError}
        isEmpty={items.length === 0}
      >
        <MetricsCharts items={items} />
        <SectionHeading index="T" title={t.tabs.metrics} />
        <MetricsTable
          items={items}
          detailed
          actionsHeader={access.canManage ? t.common.edit : undefined}
          renderActions={
            access.canManage
              ? (item) => (
                  <AnomalyEditor
                    key={`${item.id}-${item.anomalyNote}`}
                    item={item}
                    saving={save.isPending && save.variables?.id === item.id}
                    onSave={(anomalyNote) => save.mutate({ id: item.id, anomalyNote })}
                  />
                )
              : undefined
          }
        />
      </QueryState>
    </>
  );
}

export default function MetricsPage() {
  return (
    <ReviewsFrame tab="metrics">
      <MetricsContent />
    </ReviewsFrame>
  );
}
