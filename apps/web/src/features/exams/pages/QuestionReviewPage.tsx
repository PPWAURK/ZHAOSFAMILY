"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type {
  ExamQuestion,
  ExamQuestionInput,
  ExamQuestionQuery,
  ExamReviewAction,
} from "@zhao/types";

import CategoryManager from "../components/CategoryManager";
import ExamBankLayout from "../components/ExamBankLayout";
import Pagination from "../components/Pagination";
import QuestionEditorModal from "../components/QuestionEditorModal";
import ReviewBulkBar from "../components/ReviewBulkBar";
import ReviewFilterBar from "../components/ReviewFilterBar";
import ReviewQuestionCard from "../components/ReviewQuestionCard";
import type { ExamBankCopy } from "../constants/exam-bank-copy";
import { describeExamError } from "../constants/exam-errors-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import styles from "../exams.module.css";
import { useAsyncData } from "../hooks/useAsyncData";
import { useReviewShortcuts } from "../hooks/useReviewShortcuts";
import { downloadCsv } from "@/features/dashboard/utils/platformReportCsv";
import { buildExamQuestionsCsv } from "../utils/examQuestionsCsv";
import {
  createExamQuestion,
  fetchAllExamQuestions,
  fetchExamCategories,
  fetchExamQuestions,
  reviewExamQuestions,
  updateExamQuestion,
} from "../services/examQuestionsApi";

const PAGE_SIZE = 20;

type EditorState = { question: ExamQuestion | null } | null;

function initialQuery(jobId: string | null): ExamQuestionQuery {
  const parsed = Number(jobId);
  return {
    status: "DRAFT",
    page: 1,
    pageSize: PAGE_SIZE,
    ...(parsed > 0 ? { jobId: parsed } : {}),
  };
}

function ReviewContent({ copy, lang }: { copy: ExamBankCopy; lang: ExamUiLanguage }) {
  const params = useSearchParams();
  const [query, setQuery] = useState<ExamQuestionQuery>(() => initialQuery(params.get("jobId")));
  const [selected, setSelected] = useState<number[]>([]);
  const [focusIndex, setFocusIndex] = useState(0);
  const [editor, setEditor] = useState<EditorState>(null);
  const [error, setError] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const questions = useAsyncData(() => fetchExamQuestions(query), [JSON.stringify(query)]);
  const categories = useAsyncData(fetchExamCategories, []);
  const items = questions.data?.items ?? [];

  useEffect(() => {
    setSelected([]);
    setFocusIndex(0);
  }, [questions.data]);

  const filter = (patch: Partial<ExamQuestionQuery>) =>
    setQuery((current) => ({ ...current, ...patch, page: 1 }));
  const review = useCallback(
    async (ids: number[], action: ExamReviewAction) => {
      if (!ids.length) return;
      setError(null);
      try {
        await reviewExamQuestions(ids, action);
        questions.reload();
      } catch (reason) {
        setError(describeExamError(reason, lang));
      }
    },
    [lang, questions],
  );
  const focused = items[focusIndex];
  useReviewShortcuts({
    isEnabled: !editor && items.length > 0,
    onNext: useCallback(
      () => setFocusIndex((i) => Math.min(i + 1, items.length - 1)),
      [items.length],
    ),
    onPrevious: useCallback(() => setFocusIndex((i) => Math.max(i - 1, 0)), []),
    onApprove: useCallback(
      () => void (focused && review([focused.id], "approve")),
      [focused, review],
    ),
    onReject: useCallback(
      () => void (focused && review([focused.id], "reject")),
      [focused, review],
    ),
  });
  useEffect(() => {
    if (!focused || typeof document === "undefined") return;
    document
      .querySelector(`[data-question-id="${focused.id}"]`)
      ?.scrollIntoView?.({ block: "nearest" });
  }, [focused]);

  /** Exports every question matching the current filters, not just this page. */
  const exportCsv = async () => {
    setIsExporting(true);
    setError(null);
    try {
      const rows = await fetchAllExamQuestions(query);
      downloadCsv(
        `exam-questions-${new Date().toISOString().slice(0, 10)}.csv`,
        buildExamQuestionsCsv(rows),
      );
    } catch (reason) {
      setError(describeExamError(reason, lang));
    } finally {
      setIsExporting(false);
    }
  };

  const save = async (input: ExamQuestionInput) => {
    setEditorError(null);
    try {
      if (editor?.question) await updateExamQuestion(editor.question.id, input);
      else await createExamQuestion(input);
      setEditor(null);
      questions.reload();
    } catch (reason) {
      setEditorError(describeExamError(reason, lang));
    }
  };
  const toggle = (id: number) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  return (
    <>
      <CategoryManager
        categories={categories.data ?? []}
        copy={copy}
        lang={lang}
        onChanged={categories.reload}
      />
      <ReviewFilterBar
        copy={copy}
        query={query}
        categories={categories.data ?? []}
        onFilter={filter}
      />
      <ReviewBulkBar
        copy={copy}
        pageCount={items.length}
        selectedCount={selected.length}
        total={questions.data ? questions.data.total : null}
        isExporting={isExporting}
        onSelectPage={(isChecked) => setSelected(isChecked ? items.map((q) => q.id) : [])}
        onReview={(action) => void review(selected, action)}
        onCreate={() => setEditor({ question: null })}
        onExport={() => void exportCsv()}
      />

      {error ? <p className={styles.error}>{error}</p> : null}
      {questions.isLoading && !questions.data ? (
        <p className={styles.muted}>{copy.loading}</p>
      ) : null}
      {questions.error ? <p className={styles.error}>{copy.loadError}</p> : null}
      {questions.data && items.length === 0 ? <p className={styles.muted}>{copy.empty}</p> : null}
      {items.map((question, index) => (
        <ReviewQuestionCard
          key={question.id}
          question={question}
          copy={copy}
          isSelected={selected.includes(question.id)}
          isFocused={index === focusIndex}
          onToggleSelect={() => toggle(question.id)}
          onReview={(action) => void review([question.id], action)}
          onEdit={() => {
            setEditorError(null);
            setEditor({ question });
          }}
        />
      ))}
      {questions.data ? (
        <Pagination
          page={query.page ?? 1}
          pageSize={PAGE_SIZE}
          total={questions.data.total}
          labels={copy}
          onChange={(page) => setQuery((current) => ({ ...current, page }))}
        />
      ) : null}
      {editor ? (
        <QuestionEditorModal
          question={editor.question}
          categories={categories.data ?? []}
          copy={copy}
          error={editorError}
          onSave={(input) => void save(input)}
          onClose={() => setEditor(null)}
        />
      ) : null}
    </>
  );
}

export default function QuestionReviewPage() {
  return (
    <ExamBankLayout active="review" subtitle={(copy) => copy.review.subtitle}>
      {({ copy, lang }) => <ReviewContent copy={copy} lang={lang} />}
    </ExamBankLayout>
  );
}
