import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, Text, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import { Directory, File } from "expo-file-system";
import type { AuthUser, RecipeCardPage } from "@zhao/types";

import type { AuthLanguage } from "@/features/auth/authCopy";
import { authControlStyles } from "@/features/auth/AuthFormControls";
import { RECIPE_CARD_COPY } from "@/features/recipes/recipeCardCopy";
import { adjacentCards, cardTitle, pageLabel } from "@/features/recipes/recipeCardLibrary";
import { downloadRecipeCardPdf } from "@/features/recipes/recipeCardPdf";
import { recipeCardStyles as styles } from "@/features/recipes/recipeCardStyles";
import { ensurePdfJsAssets } from "@/features/training/pdfJsAssets";
import { buildPdfViewerHtml, buildPdfWatermarkIdentity } from "@/features/training/trainingViewer";

type ViewerState =
  | { status: "loading" }
  | { status: "ready"; uri: string; baseUri: string }
  | { status: "error" };

type RecipeCardPdfModalProps = {
  /** The cards the viewer can page through (e.g. one category). */
  cards: RecipeCardPage[];
  cardId: number | null;
  language: AuthLanguage;
  user: AuthUser;
  onChange: (cardId: number) => void;
  onClose: () => void;
};

/** Prepares a viewer for the card's PDF: native on iOS, pdf.js on Android. */
async function prepareViewer(card: RecipeCardPage, user: AuthUser): Promise<ViewerState> {
  const { fileUri, directoryUri } = await downloadRecipeCardPdf(card.id, user.id);
  if (Platform.OS === "ios") {
    return { status: "ready", uri: fileUri, baseUri: directoryUri };
  }

  const pdfDirectory = new Directory(directoryUri);
  const viewerFile = new File(pdfDirectory, "pdf-viewer.html");
  const base64Data = await new File(fileUri).base64();
  await ensurePdfJsAssets(pdfDirectory);
  await viewerFile.write(buildPdfViewerHtml(base64Data, buildPdfWatermarkIdentity(user)));
  return { status: "ready", uri: viewerFile.uri, baseUri: pdfDirectory.uri };
}

function ViewerBody({ cards, cardId, language, user, onChange, onClose }: RecipeCardPdfModalProps) {
  const copy = RECIPE_CARD_COPY[language];
  const insets = useSafeAreaInsets();
  const { colors } = authControlStyles;
  const card = cards.find((item) => item.id === cardId) ?? null;
  const adjacent = card ? adjacentCards(cards, card.id) : null;
  const [viewer, setViewer] = useState<ViewerState>({ status: "loading" });

  useEffect(() => {
    if (!card) return;
    let isCancelled = false;
    setViewer({ status: "loading" });

    prepareViewer(card, user)
      .then((next) => {
        if (!isCancelled) setViewer(next);
      })
      .catch(() => {
        if (!isCancelled) setViewer({ status: "error" });
      });

    return () => {
      isCancelled = true;
    };
  }, [card, user]);

  const goTo = (target: RecipeCardPage | null | undefined) => {
    if (target) onChange(target.id);
  };

  return (
    <View style={styles.viewer}>
      <View style={[styles.viewerHeader, { paddingTop: insets.top + 8 }]}>
        <View style={styles.viewerTitles}>
          <Text numberOfLines={1} style={styles.viewerTitle}>
            {card ? cardTitle(card, language) : ""}
          </Text>
          <Text style={styles.meta}>
            {card
              ? [pageLabel(card.sourcePage, language), copy.zoomHint].filter(Boolean).join(" · ")
              : ""}
          </Text>
        </View>
        <Pressable
          accessibilityLabel={copy.close}
          accessibilityRole="button"
          onPress={onClose}
          style={styles.closeButton}
        >
          <Ionicons color={colors.ink} name="close" size={26} />
        </Pressable>
      </View>

      {viewer.status === "loading" ? (
        <View style={styles.viewerState}>
          <ActivityIndicator />
          <Text style={styles.meta}>{copy.openLoading}</Text>
        </View>
      ) : null}
      {viewer.status === "error" ? (
        <View style={styles.viewerState}>
          <Text style={styles.meta}>{copy.openError}</Text>
        </View>
      ) : null}
      {viewer.status === "ready" ? (
        <WebView
          key={cardId}
          allowFileAccess
          allowFileAccessFromFileURLs
          allowingReadAccessToURL={viewer.baseUri}
          mixedContentMode="always"
          originWhitelist={["*"]}
          source={{ uri: viewer.uri }}
          startInLoadingState
          style={{ flex: 1 }}
          onError={() => setViewer({ status: "error" })}
        />
      ) : null}

      {adjacent ? (
        <View style={[styles.viewerBar, { paddingBottom: insets.bottom + 6 }]}>
          <Pressable
            accessibilityRole="button"
            disabled={!adjacent.previous}
            onPress={() => goTo(adjacent.previous)}
            style={[styles.navButton, !adjacent.previous && styles.navButtonDisabled]}
          >
            <Ionicons color={colors.red} name="chevron-back" size={18} />
            <Text style={styles.navText}>{copy.previous}</Text>
          </Pressable>
          <Text style={styles.meta}>
            {adjacent.position} / {adjacent.total}
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={!adjacent.next}
            onPress={() => goTo(adjacent.next)}
            style={[styles.navButton, !adjacent.next && styles.navButtonDisabled]}
          >
            <Text style={styles.navText}>{copy.next}</Text>
            <Ionicons color={colors.red} name="chevron-forward" size={18} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export function RecipeCardPdfModal(props: RecipeCardPdfModalProps) {
  return (
    <Modal animationType="slide" visible={props.cardId !== null} onRequestClose={props.onClose}>
      {/* A Modal is a separate native tree, so it needs its own safe-area provider. */}
      <SafeAreaProvider>
        <ViewerBody {...props} />
      </SafeAreaProvider>
    </Modal>
  );
}
