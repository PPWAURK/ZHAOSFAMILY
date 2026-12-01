"use client";

import { useState } from "react";
import type { ExamCategory, ExamTemplate, ExamTemplateInput, KnowledgeMaterial } from "@zhao/types";

import ExamBankLayout from "../components/ExamBankLayout";
import TemplateCard from "../components/TemplateCard";
import cardStyles from "../components/TemplateCard.module.css";
import TemplateQuestionStats from "../components/TemplateQuestionStats";
import TemplateEditorModal from "../components/TemplateEditorModal";
import type { ExamBankCopy } from "../constants/exam-bank-copy";
import { describeExamError } from "../constants/exam-errors-copy";
import type { ExamUiLanguage } from "../constants/exam-languages";
import styles from "../exams.module.css";
import { useAsyncData } from "../hooks/useAsyncData";
import { useConfirmAction } from "../hooks/useConfirmAction";
import { fetchExamCategories } from "../services/examQuestionsApi";
import {
  createExamTemplate,
  deleteExamTemplate,
  fetchExamTemplates,
  updateExamTemplate,
} from "../services/examTemplatesApi";
import { fetchKnowledgeMaterials } from "../services/knowledgeBaseApi";

type EditorState = { template: ExamTemplate | null } | null;

function TemplatesContent({ copy, lang }: { copy: ExamBankCopy; lang: ExamUiLanguage }) {
  const confirm = useConfirmAction();
  const templates = useAsyncData(fetchExamTemplates, []);
  const lookups = useAsyncData<[ExamCategory[], KnowledgeMaterial[]]>(
    () => Promise.all([fetchExamCategories(), fetchKnowledgeMaterials()]),
    [],
  );
  const [editor, setEditor] = useState<EditorState>(null);
  const [statsFor, setStatsFor] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const labels = copy.templates;
  const statsTemplate = templates.data?.find((t) => t.id === statsFor) ?? null;

  const save = async (input: ExamTemplateInput) => {
    setEditorError(null);
    try {
      if (editor?.template) await updateExamTemplate(editor.template.id, input);
      else await createExamTemplate(input);
      setEditor(null);
      templates.reload();
    } catch (reason) {
      setEditorError(describeExamError(reason, lang));
    }
  };
  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      templates.reload();
    } catch (reason) {
      setError(describeExamError(reason, lang));
    }
  };
  const remove = async (template: ExamTemplate) => {
    if (await confirm({ message: `${template.titleZh}: ${copy.confirmDelete}`, tone: "danger" })) {
      await run(() => deleteExamTemplate(template.id));
    }
  };

  return (
    <>
      <div className={styles.actions} style={{ marginBottom: 20 }}>
        <button
          type="button"
          className={styles.buttonPrimary}
          onClick={() => setEditor({ template: null })}
        >
          {labels.newTemplate}
        </button>
      </div>
      {error ? <p className={styles.error}>{error}</p> : null}
      {templates.isLoading && !templates.data ? (
        <p className={styles.muted}>{copy.loading}</p>
      ) : null}
      {templates.error ? <p className={styles.error}>{copy.loadError}</p> : null}
      {templates.data?.length === 0 ? <p className={styles.muted}>{copy.empty}</p> : null}
      {templates.data?.length ? (
        <div className={cardStyles.grid}>
          {templates.data.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              copy={copy}
              lang={lang}
              isStatsOpen={statsFor === template.id}
              onEdit={() => {
                setEditorError(null);
                setEditor({ template });
              }}
              onToggleActive={() =>
                void run(() => updateExamTemplate(template.id, { isActive: !template.isActive }))
              }
              onToggleStats={() => setStatsFor(statsFor === template.id ? null : template.id)}
              onDelete={() => void remove(template)}
            />
          ))}
        </div>
      ) : null}
      {statsTemplate ? (
        <TemplateQuestionStats
          templateId={statsTemplate.id}
          title={lang === "fr" ? statsTemplate.titleFr : statsTemplate.titleZh}
          copy={copy}
        />
      ) : null}
      {editor ? (
        <TemplateEditorModal
          template={editor.template}
          categories={lookups.data?.[0] ?? []}
          materials={(lookups.data?.[1] ?? []).filter((m) => m.status === "READY")}
          copy={copy}
          lang={lang}
          error={editorError}
          onSave={(input) => void save(input)}
          onClose={() => setEditor(null)}
        />
      ) : null}
    </>
  );
}

export default function ExamTemplatesPage() {
  return (
    <ExamBankLayout active="templates" subtitle={(copy) => copy.templates.subtitle}>
      {({ copy, lang }) => <TemplatesContent copy={copy} lang={lang} />}
    </ExamBankLayout>
  );
}
