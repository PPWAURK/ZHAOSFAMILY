"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { googleReviewsQueryKeys } from "@zhao/api";
import type { GoogleScorecardItem, UpdateGoogleScorecardRequest } from "@zhao/types";

import { useReviewsToast } from "../hooks/useReviewsToast";

import MonthSelect from "../components/MonthSelect";
import QueryState from "../components/QueryState";
import ReviewsFrame from "../components/ReviewsFrame";
import ScorecardCharts from "../components/ScorecardCharts";
import ScorecardEditor from "../components/ScorecardEditor";
import ScorecardTable from "../components/ScorecardTable";
import SectionHeading from "../components/SectionHeading";
import { useReviews } from "../hooks/ReviewsContext";
import { useMonthSelection } from "../hooks/useMonthSelection";
import { googleReviewsApi } from "../services/reviewsApi";
import styles from "../reviews.module.css";
import { errorMessage } from "../utils/format";

type SaveVariables = { id: number; input: UpdateGoogleScorecardRequest };

function ScorecardContent() {
  const { t } = useReviews();
  const toast = useReviewsToast();
  const queryClient = useQueryClient();
  const { months, month, setMonth } = useMonthSelection();

  const listKey = googleReviewsQueryKeys.scorecards(month);
  const query = useQuery({
    queryKey: listKey,
    queryFn: () => googleReviewsApi.listScorecards(month),
    enabled: month !== undefined,
  });

  const save = useMutation({
    mutationFn: ({ id, input }: SaveVariables) => googleReviewsApi.updateScorecard(id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData<GoogleScorecardItem[]>(listKey, (current) =>
        current?.map((item) => (item.id === updated.id ? updated : item)),
      );
      void queryClient.invalidateQueries({ queryKey: ["google-reviews", "overview"] });
      toast.success(t.common.saved);
    },
    onError: (error) => toast.error(errorMessage(error, t.common.saveError)),
  });

  const items = query.data ?? [];

  return (
    <>
      <div className={styles.toolbar}>
        <MonthSelect months={months} value={month} onChange={setMonth} />
        <p className={styles.hint}>{t.scorecard.hint}</p>
      </div>
      <QueryState
        isLoading={query.isLoading || month === undefined}
        isError={query.isError}
        isEmpty={items.length === 0}
      >
        <ScorecardCharts items={items} />
        <SectionHeading index="T" title={t.viz.scorecardTitle} />
        <ScorecardTable
          items={items}
          actionsHeader={t.common.edit}
          renderActions={(item) => (
            <ScorecardEditor
              key={`${item.id}-${item.caseCount}-${item.scoreNote}`}
              item={item}
              saving={save.isPending && save.variables?.id === item.id}
              onSave={(input) => save.mutate({ id: item.id, input })}
              onInvalid={(message) => toast.error(message)}
            />
          )}
        />
      </QueryState>
    </>
  );
}

export default function ScorecardPage() {
  return (
    <ReviewsFrame tab="scorecard">
      <ScorecardContent />
    </ReviewsFrame>
  );
}
