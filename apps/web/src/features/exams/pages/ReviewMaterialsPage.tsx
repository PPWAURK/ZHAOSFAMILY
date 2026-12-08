"use client";

import { useCallback, useState } from "react";
import type { ExamReviewMaterial } from "@zhao/types";

import { useAuth } from "@/features/auth/context/AuthContext";

import ExamsLayout from "../components/ExamsLayout";
import ReviewMaterialCard from "../components/ReviewMaterialCard";
import ReviewMaterialUploadForm from "../components/ReviewMaterialUploadForm";
import ReviewMaterialViewer from "../components/ReviewMaterialViewer";
import { EXAM_REVIEW_COPY } from "../constants/exam-review-copy";
import styles from "../exams.module.css";
import { useAsyncData } from "../hooks/useAsyncData";
import { useExamLanguage } from "../hooks/useExamLanguage";
import { fetchReviewMaterials } from "../services/reviewMaterialsApi";
import { canRunSessions, canTakeOnlineExams } from "../utils/examAccess";

export default function ReviewMaterialsPage() {
  const { user } = useAuth();
  const [lang, setLang] = useExamLanguage();
  const copy = EXAM_REVIEW_COPY[lang];
  const canManage = canRunSessions(user);
  const materials = useAsyncData(fetchReviewMaterials, [], canTakeOnlineExams(user));
  const [opened, setOpened] = useState<ExamReviewMaterial | null>(null);
  const closeViewer = useCallback(() => setOpened(null), []);

  return (
    <ExamsLayout
      active="materials"
      lang={lang}
      onLanguageChange={setLang}
      title={copy.title}
      subtitle={copy.subtitle}
    >
      {canManage ? (
        <ReviewMaterialUploadForm copy={copy} lang={lang} onUploaded={materials.reload} />
      ) : null}
      {materials.isLoading ? <p className={styles.muted}>{copy.loading}</p> : null}
      {materials.error ? <p className={styles.error}>{copy.loadError}</p> : null}
      {materials.data?.length === 0 ? <p className={styles.muted}>{copy.empty}</p> : null}
      <div className={styles.cardGrid}>
        {materials.data?.map((material) => (
          <ReviewMaterialCard
            key={`${material.id}-${material.updatedAt}`}
            material={material}
            copy={copy}
            lang={lang}
            canManage={canManage}
            onOpen={() => setOpened(material)}
            onChanged={materials.reload}
          />
        ))}
      </div>
      {opened ? <ReviewMaterialViewer material={opened} copy={copy} onClose={closeViewer} /> : null}
    </ExamsLayout>
  );
}
