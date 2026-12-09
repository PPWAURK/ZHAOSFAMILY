import { useEffect, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Directory, File } from "expo-file-system";
import { WebView } from "react-native-webview";
import type { AuthUser, ExamReviewMaterial } from "@zhao/types";

import { ZhaoLoadingIndicator } from "@/components/ZhaoLoadingIndicator";
import { fetchReviewMaterialViewUrl } from "@/features/exams/examApi";
import type { ExamCopy } from "@/features/exams/examCopy";
import { ensurePdfJsAssets } from "@/features/training/pdfJsAssets";
import { trainingStyles as styles } from "@/features/training/trainingStyles";
import { buildPdfViewerHtml, buildPdfWatermarkIdentity } from "@/features/training/trainingViewer";
import { createUserMediaCacheDirectory } from "@/lib/mediaCache";

type ExamReviewViewerModalProps = {
  copy: ExamCopy;
  material: ExamReviewMaterial | null;
  user: AuthUser;
  onClose: () => void;
};

type ViewerSource = { fileUri: string; baseUri: string };

const PDF_FILE_NAME = "material.pdf";
const VIEWER_FILE_NAME = "pdf-viewer.html";

function cacheDirectoryFor(material: ExamReviewMaterial, userId: number | string): Directory {
  const version = Date.parse(material.updatedAt);
  const stamp = Number.isNaN(version) ? "unknown" : String(version);
  return createUserMediaCacheDirectory(userId, "exam-review", `material-${material.id}-${stamp}`);
}

/** Downloads the signed PDF into the user's cache and writes the pdf.js viewer page next to it. */
async function prepareViewer(material: ExamReviewMaterial, user: AuthUser): Promise<ViewerSource> {
  const directory = cacheDirectoryFor(material, user.id);
  directory.create({ idempotent: true, intermediates: true });

  const pdfFile = new File(directory, PDF_FILE_NAME);
  if (!pdfFile.exists || pdfFile.size === 0) {
    const { url } = await fetchReviewMaterialViewUrl(material.id);
    await File.downloadFileAsync(url, pdfFile, { idempotent: true });
  }

  const viewerFile = new File(directory, VIEWER_FILE_NAME);
  await ensurePdfJsAssets(directory);
  viewerFile.write(buildPdfViewerHtml(await pdfFile.base64(), buildPdfWatermarkIdentity(user)));
  return { fileUri: viewerFile.uri, baseUri: directory.uri };
}

/** Read-only, full-screen PDF viewer: no print and no share, unlike the training viewer. */
export function ExamReviewViewerModal({
  copy,
  material,
  user,
  onClose,
}: ExamReviewViewerModalProps) {
  const insets = useSafeAreaInsets();
  const [source, setSource] = useState<ViewerSource | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const materialId = material?.id ?? null;

  useEffect(() => {
    setSource(null);
    setHasError(false);
    if (!material) return;

    let isCancelled = false;
    setIsLoading(true);
    prepareViewer(material, user)
      .then((next) => {
        if (!isCancelled) setSource(next);
      })
      .catch(() => {
        if (!isCancelled) setHasError(true);
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false);
      });
    return () => {
      isCancelled = true;
    };
  }, [materialId, attempt, user.id]);

  return (
    <Modal
      animationType="slide"
      presentationStyle="fullScreen"
      visible={material !== null}
      onRequestClose={onClose}
    >
      <SafeAreaView
        edges={["top", "bottom"]}
        style={[styles.viewerRoot, { paddingTop: insets.top }]}
      >
        <View style={styles.viewerHeader}>
          <View style={styles.viewerHeaderTitleGroup}>
            <Text style={styles.viewerHeaderMeta}>{copy.materials.title}</Text>
            <Text style={styles.viewerHeaderTitle} numberOfLines={2}>
              {material?.title ?? "-"}
            </Text>
          </View>
          <Pressable accessibilityRole="button" style={styles.previewCloseButton} onPress={onClose}>
            <Text style={styles.refreshButtonText}>{copy.materials.close}</Text>
          </Pressable>
        </View>
        <View style={styles.viewerBody}>
          {source ? (
            <WebView
              allowFileAccess
              allowFileAccessFromFileURLs
              allowingReadAccessToURL={source.baseUri}
              originWhitelist={["*"]}
              source={{ uri: source.fileUri }}
              style={styles.previewWebView}
              onError={() => setHasError(true)}
            />
          ) : null}
          {isLoading ? (
            <View style={styles.viewerLoadingOverlay}>
              <ZhaoLoadingIndicator label={copy.materials.opening} variant="overlay" />
            </View>
          ) : null}
          {hasError ? (
            <View style={styles.viewerErrorOverlay}>
              <Text style={styles.message}>{copy.materials.openError}</Text>
              <Pressable style={styles.refreshButton} onPress={() => setAttempt((n) => n + 1)}>
                <Text style={styles.refreshButtonText}>{copy.retry}</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}
