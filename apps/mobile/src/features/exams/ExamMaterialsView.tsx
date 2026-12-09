import { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import type { AuthUser, ExamReviewMaterial } from "@zhao/types";

import { EmptyState, ErrorState } from "@/components/ContentState";
import { FeedbackPressable } from "@/components/FeedbackPressable";
import { ZhaoLoadingIndicator } from "@/components/ZhaoLoadingIndicator";
import { fetchReviewMaterials } from "@/features/exams/examApi";
import { describeExamError, type ExamCopy } from "@/features/exams/examCopy";
import { ExamReviewViewerModal } from "@/features/exams/ExamReviewViewerModal";
import { examColors, examStyles as styles } from "@/features/exams/examStyles";

type ExamMaterialsViewProps = {
  copy: ExamCopy;
  user: AuthUser;
  formatDate: (value: string) => string;
  onBack: () => void;
};

/** Review materials (PDF, read-only) that examiners upload for candidates. */
export function ExamMaterialsView({ copy, user, formatDate, onBack }: ExamMaterialsViewProps) {
  const [opened, setOpened] = useState<ExamReviewMaterial | null>(null);
  const query = useQuery({
    queryKey: ["exams", "review-materials"],
    queryFn: fetchReviewMaterials,
  });

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />
      }
    >
      <FeedbackPressable accessibilityRole="button" onPress={onBack} style={styles.linkButton}>
        <Ionicons name="chevron-back" size={16} color={examColors.red} />
        <Text style={styles.linkButtonText}>{copy.backToList}</Text>
      </FeedbackPressable>
      <Text style={styles.title}>{copy.materials.title}</Text>
      <Text style={styles.subtitle}>{copy.materials.subtitle}</Text>
      {query.isLoading ? <ZhaoLoadingIndicator label={copy.loading} /> : null}
      {query.error ? (
        <ErrorState
          title={copy.loadError}
          description={describeExamError(query.error, copy)}
          actionLabel={copy.retry}
          onAction={() => void query.refetch()}
        />
      ) : null}
      {query.data?.length === 0 ? (
        <EmptyState title={copy.materials.empty} description={copy.materials.emptyDetail} />
      ) : null}
      {query.data?.map((material) => (
        <FeedbackPressable
          key={material.id}
          accessibilityRole="button"
          onPress={() => setOpened(material)}
          style={styles.historyRow}
        >
          <Text style={styles.historyTitle}>{material.title}</Text>
          {material.description ? <Text style={styles.muted}>{material.description}</Text> : null}
          <View style={styles.metaRow}>
            <Text style={styles.metaChip}>PDF · {copy.materials.size(material.sizeBytes)}</Text>
            <Text style={styles.muted}>{formatDate(material.createdAt)}</Text>
          </View>
          <Text style={styles.linkButtonText}>{copy.materials.view}</Text>
        </FeedbackPressable>
      ))}
      <ExamReviewViewerModal
        copy={copy}
        material={opened}
        user={user}
        onClose={() => setOpened(null)}
      />
    </ScrollView>
  );
}
