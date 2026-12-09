"use client";

import { useState } from "react";
import type { ExamResultQuery, ExamResultRow, ExamTemplate } from "@zhao/types";

import { fetchRestaurants } from "@/features/stores/services/restaurantsApi";
import type { RestaurantApiRecord } from "@/features/stores/types/store";
import { downloadCsv } from "@/features/dashboard/utils/platformReportCsv";

import ExamBankLayout from "../components/ExamBankLayout";
import Pagination from "../components/Pagination";
import ResultsFilterBar from "../components/ResultsFilterBar";
import ResultsTable from "../components/ResultsTable";
import bar from "../components/FilterToolbar.module.css";
import type { ExamBankCopy } from "../constants/exam-bank-copy";
import { describeExamError } from "../constants/exam-errors-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import styles from "../exams.module.css";
import { useAsyncData } from "../hooks/useAsyncData";
import { fetchExamResults } from "../services/examResultsApi";
import { fetchExamTemplates } from "../services/examTemplatesApi";
import { buildExamResultsCsv } from "../utils/examResultsCsv";

const PAGE_SIZE = 50;
const EXPORT_PAGE_SIZE = 1000;

/** Fetches every page of the current filter (1000 rows per request) for the CSV. */
async function fetchAllResults(query: ExamResultQuery): Promise<ExamResultRow[]> {
  const rows: ExamResultRow[] = [];
  for (let page = 1; ; page += 1) {
    const result = await fetchExamResults({ ...query, page, pageSize: EXPORT_PAGE_SIZE });
    rows.push(...result.items);
    if (rows.length >= result.total || result.items.length === 0) return rows;
  }
}

function ResultsContent({ copy, lang }: { copy: ExamBankCopy; lang: ExamUiLanguage }) {
  const [query, setQuery] = useState<ExamResultQuery>({ page: 1, pageSize: PAGE_SIZE });
  const [error, setError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const results = useAsyncData(() => fetchExamResults(query), [JSON.stringify(query)]);
  const lookups = useAsyncData<[ExamTemplate[], RestaurantApiRecord[]]>(
    () => Promise.all([fetchExamTemplates(), fetchRestaurants()]),
    [],
  );
  const labels = copy.results;
  const filter = (patch: Partial<ExamResultQuery>) =>
    setQuery((current) => ({ ...current, ...patch, page: 1 }));
  const title = (row: { titleZh: string; titleFr: string }) =>
    lang === "zh" ? row.titleZh : row.titleFr;

  const exportCsv = async () => {
    setIsExporting(true);
    setError(null);
    try {
      const rows = await fetchAllResults(query);
      downloadCsv(
        `exam-results-${new Date().toISOString().slice(0, 10)}.csv`,
        buildExamResultsCsv(rows),
      );
    } catch (reason) {
      setError(describeExamError(reason, lang));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <>
      <ResultsFilterBar
        copy={copy}
        lang={lang}
        query={query}
        templates={lookups.data?.[0] ?? []}
        restaurants={lookups.data?.[1] ?? []}
        templateTitle={title}
        onFilter={filter}
      />
      <div className={bar.bar}>
        <span className={bar.count}>
          <strong>{results.data ? labels.total(results.data.total) : ""}</strong>
        </span>
        <button
          type="button"
          className={styles.button}
          disabled={isExporting || !results.data?.total}
          onClick={() => void exportCsv()}
        >
          {labels.exportCsv}
        </button>
      </div>
      {error ? <p className={styles.error}>{error}</p> : null}
      {results.isLoading && !results.data ? <p className={styles.muted}>{copy.loading}</p> : null}
      {results.error ? <p className={styles.error}>{copy.loadError}</p> : null}
      {results.data?.items.length === 0 ? <p className={styles.muted}>{copy.empty}</p> : null}
      {results.data?.items.length ? (
        <ResultsTable copy={copy} lang={lang} rows={results.data.items} />
      ) : null}
      {results.data ? (
        <Pagination
          page={query.page ?? 1}
          pageSize={PAGE_SIZE}
          total={results.data.total}
          labels={copy}
          onChange={(page) => setQuery((current) => ({ ...current, page }))}
        />
      ) : null}
    </>
  );
}

export default function ExamResultsPage() {
  return (
    <ExamBankLayout
      active="results"
      permission="exam.result.view"
      subtitle={(copy) => copy.results.subtitle}
    >
      {({ copy, lang }) => <ResultsContent copy={copy} lang={lang} />}
    </ExamBankLayout>
  );
}
