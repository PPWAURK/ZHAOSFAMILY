"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ExamCategory, ExamQuestionStats, ExamQuestionStatus } from "@zhao/types";

import { useAuth } from "@/features/auth/context/AuthContext";

import AccessSettingsPanel from "../components/AccessSettingsPanel";
import CategoryBars from "../components/CategoryBars";
import ExamBankLayout from "../components/ExamBankLayout";
import PoolSummary from "../components/PoolSummary";
import type { ExamBankCopy } from "../constants/exam-bank-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import styles from "../exams.module.css";
import { useAsyncData } from "../hooks/useAsyncData";
import { fetchExamCategories, fetchExamQuestionStats } from "../services/examQuestionsApi";
import { hasExamPermission } from "../utils/examAccess";

const STATUSES: ExamQuestionStatus[] = ["DRAFT", "APPROVED", "REJECTED", "ARCHIVED"];
const STATUS_TONES: Record<ExamQuestionStatus, string> = {
  DRAFT: "toneWait",
  APPROVED: "toneOk",
  REJECTED: "toneBad",
  ARCHIVED: "toneMute",
};

function OverviewContent({ copy, lang }: { copy: ExamBankCopy; lang: ExamUiLanguage }) {
  const stats = useAsyncData<[ExamQuestionStats, ExamCategory[]]>(
    () => Promise.all([fetchExamQuestionStats(), fetchExamCategories()]),
    [],
  );
  if (stats.isLoading) return <p className={styles.muted}>{copy.loading}</p>;
  if (stats.error || !stats.data) return <p className={styles.error}>{copy.loadError}</p>;

  const [summary, categories] = stats.data;
  const approved = summary.byStatus.APPROVED ?? 0;

  return (
    <>
      <PoolSummary
        poolLabel={copy.overview.approvedPool}
        poolTotal={approved}
        types={(["single", "multiple", "boolean"] as const).map((type) => ({
          key: type,
          label: copy.types[type],
          count: summary.approvedByType[type] ?? 0,
        }))}
        statusTitle={copy.overview.byStatus}
        statuses={STATUSES.map((status) => ({
          key: status,
          label: copy.questionStatuses[status],
          count: summary.byStatus[status] ?? 0,
          tone: STATUS_TONES[status],
        }))}
      />

      <h2 className={styles.sectionTitle}>{copy.overview.byCategory}</h2>
      {summary.approvedByCategory.length === 0 ? (
        <p className={styles.muted}>{copy.empty}</p>
      ) : (
        <CategoryBars
          rows={[...summary.approvedByCategory]
            .sort((x, y) => y.count - x.count)
            .map((row) => {
              const category = categories.find((c) => c.id === row.categoryId);
              return {
                key: row.categoryId ?? "none",
                nameZh: category ? category.nameZh : copy.overview.uncategorized,
                nameFr: category ? category.nameFr : null,
                count: row.count,
              };
            })}
        />
      )}

      <AccessSettingsPanel copy={copy} lang={lang} />
    </>
  );
}

export default function ExamBankOverviewPage() {
  const { user } = useAuth();
  const router = useRouter();
  const isResultsOnly =
    hasExamPermission(user, "exam.result.view") && !hasExamPermission(user, "exam.bank.manage");

  // The menu entry is shared: viewers who cannot manage the bank go straight to results.
  useEffect(() => {
    if (isResultsOnly) router.replace("/dashboard/exam-bank/results");
  }, [isResultsOnly, router]);

  return (
    <ExamBankLayout active="overview" subtitle={(copy) => copy.overview.subtitle}>
      {({ copy, lang }) => <OverviewContent copy={copy} lang={lang} />}
    </ExamBankLayout>
  );
}
