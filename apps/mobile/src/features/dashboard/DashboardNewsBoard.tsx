import { Ionicons } from "@expo/vector-icons";
import { createVideoPlayer, VideoView } from "expo-video";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Image, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { WebView } from "react-native-webview";

import { ZhaoLoadingIndicator } from "@/components/ZhaoLoadingIndicator";
import { authControlStyles } from "@/features/auth/AuthFormControls";
import type { DashboardCopy } from "@/features/dashboard/dashboardCopy";
import { dashboardNewsBoardStyles as styles } from "@/features/dashboard/dashboardNewsBoardStyles";
import { createDashboardNewsPdfViewer } from "@/features/dashboard/dashboardNewsPdfPreview";
import type {
  DashboardNewsAttachment,
  DashboardNewsPost,
} from "@/features/dashboard/dashboardNewsApi";
import {
  buildDashboardNewsImageViewerHtml,
  findDashboardNewsBodyImage,
  formatDashboardNewsDate,
  isDashboardNewsSummaryDistinct,
  NEWS_CATEGORY_FILTERS,
  resolveNewsDeskCategory,
  stripDashboardNewsFormatting,
  type NewsDeskCategory,
} from "@/features/dashboard/dashboardNewsPresentation";
import type { MobileOnboardingTargetBounds } from "@/features/onboarding/mobileOnboardingState";
import zhaoSealSource from "../../../assets/title-frames/zhao-seal.png";

type DashboardNewsBoardProps = {
  activeCategory: NewsDeskCategory;
  activeIndex: number;
  copy: DashboardCopy;
  error: string;
  isConfirmingRead: boolean;
  isLoading: boolean;
  onConfirmRead: (postId: string) => void;
  onMove: (direction: "previous" | "next") => void;
  onOpenPost: (post: DashboardNewsPost) => void;
  onSearchChange: (value: string) => void;
  onSelectCategory: (category: NewsDeskCategory) => void;
  onCategoryTargetMeasure?: (
    category: NewsDeskCategory,
    bounds: MobileOnboardingTargetBounds,
  ) => void;
  posts: DashboardNewsPost[];
  searchTerm: string;
  userId: number | string;
  visiblePosts: DashboardNewsPost[];
};

type FeaturedMedia =
  | { kind: "image"; src: string; alt: string }
  | { kind: "video"; src: string; alt: string }
  | { kind: "pdf"; attachment: DashboardNewsAttachment; src: string; alt: string }
  | null;

function getAttachmentKind(
  attachment: DashboardNewsAttachment | null,
): "image" | "video" | "pdf" | null {
  if (!attachment) return null;

  const mimeType = attachment.mimeType.toLowerCase();
  const fileName = attachment.name.toLowerCase();

  if (mimeType.startsWith("image/") || /\.(avif|gif|jpe?g|png|webp)$/.test(fileName)) {
    return "image";
  }
  if (mimeType.startsWith("video/") || /\.(m4v|mov|mp4|webm)$/.test(fileName)) {
    return "video";
  }
  if (mimeType === "application/pdf" || fileName.endsWith(".pdf")) {
    return "pdf";
  }

  return null;
}

function getFeaturedMedia(post: DashboardNewsPost): FeaturedMedia {
  const attachmentKind = getAttachmentKind(post.attachment);

  if (attachmentKind && post.attachment?.href) {
    if (attachmentKind === "pdf") {
      return {
        kind: "pdf",
        attachment: post.attachment,
        src: post.attachment.href,
        alt: post.attachment.name || post.title,
      };
    }

    return {
      kind: attachmentKind,
      src: post.attachment.href,
      alt: post.attachment.name || post.title,
    };
  }

  const bodyImage = findDashboardNewsBodyImage(post.body);

  return bodyImage ? { kind: "image", src: bodyImage.src, alt: bodyImage.alt || post.title } : null;
}

function NewsVideo({ isFullscreen = false, uri }: { isFullscreen?: boolean; uri: string }) {
  const [player] = useState(() => createVideoPlayer({ uri }));

  useEffect(
    () => () => {
      player.release();
    },
    [player],
  );

  return (
    <VideoView
      contentFit="contain"
      nativeControls
      player={player}
      style={isFullscreen ? styles.fullscreenVideo : styles.featureVideo}
      surfaceType={Platform.OS === "android" ? "textureView" : undefined}
    />
  );
}

function NewsPdf({
  attachment,
  isFullscreen = false,
  onError,
  userId,
}: {
  attachment: DashboardNewsAttachment;
  isFullscreen?: boolean;
  onError: () => void;
  userId: number | string;
}) {
  const [viewer, setViewer] = useState<{ baseUri: string; fileUri: string } | null>(null);

  useEffect(() => {
    let isCancelled = false;

    void createDashboardNewsPdfViewer(attachment, userId)
      .then((nextViewer) => {
        if (!isCancelled) setViewer(nextViewer);
      })
      .catch(() => {
        if (!isCancelled) onError();
      });

    return () => {
      isCancelled = true;
    };
  }, [attachment, onError, userId]);

  if (!viewer) {
    return <ZhaoLoadingIndicator />;
  }

  return (
    <WebView
      allowFileAccess
      allowFileAccessFromFileURLs
      allowingReadAccessToURL={viewer.baseUri}
      mixedContentMode="always"
      bounces
      nestedScrollEnabled
      originWhitelist={["*"]}
      scalesPageToFit
      scrollEnabled
      setBuiltInZoomControls
      setDisplayZoomControls={false}
      setSupportMultipleWindows={false}
      showsHorizontalScrollIndicator
      showsVerticalScrollIndicator
      source={{ uri: viewer.fileUri }}
      style={isFullscreen ? styles.fullscreenPdf : styles.featurePdf}
      onError={onError}
    />
  );
}

function NewsFeaturedMedia({
  isFullscreen = false,
  media,
  userId,
}: {
  isFullscreen?: boolean;
  media: FeaturedMedia;
  userId: number | string;
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => setHasError(false), [media?.src]);

  if (!media || hasError) {
    return (
      <View style={isFullscreen ? styles.fullscreenFallback : styles.featureFallback}>
        <Image source={zhaoSealSource} style={styles.featureFallbackSeal} resizeMode="contain" />
        <Text style={styles.featureFallbackText}>ZHAO&apos;S FAMILY</Text>
      </View>
    );
  }

  if (media.kind === "video") {
    return <NewsVideo key={media.src} isFullscreen={isFullscreen} uri={media.src} />;
  }

  if (media.kind === "pdf") {
    return (
      <View style={isFullscreen ? styles.fullscreenPdfFrame : styles.featurePdfFrame}>
        <NewsPdf
          attachment={media.attachment}
          isFullscreen={isFullscreen}
          onError={() => setHasError(true)}
          userId={userId}
        />
      </View>
    );
  }

  return (
    <WebView
      accessibilityLabel={media.alt}
      bounces
      nestedScrollEnabled
      originWhitelist={["*"]}
      scalesPageToFit
      scrollEnabled
      setBuiltInZoomControls
      setDisplayZoomControls={false}
      setSupportMultipleWindows={false}
      showsHorizontalScrollIndicator
      showsVerticalScrollIndicator
      source={{
        html: buildDashboardNewsImageViewerHtml(media.src, isFullscreen ? "contain" : "cover"),
      }}
      style={isFullscreen ? styles.fullscreenImage : styles.featureImage}
      onError={() => setHasError(true)}
      onMessage={(event) => {
        if (event.nativeEvent.data === "image-error") setHasError(true);
      }}
    />
  );
}

function NewsFullscreenModal({
  copy,
  media,
  onClose,
  userId,
  visible,
}: {
  copy: DashboardCopy;
  media: FeaturedMedia;
  onClose: () => void;
  userId: number | string;
  visible: boolean;
}) {
  return (
    <Modal
      animationType="fade"
      presentationStyle="fullScreen"
      statusBarTranslucent
      transparent={false}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.fullscreenModal}>
        <View style={styles.fullscreenHeader}>
          <Text numberOfLines={1} style={styles.fullscreenTitle}>
            {media?.alt || copy.newsAttachment}
          </Text>
          <Pressable
            accessibilityLabel={copy.newsReaderClose}
            accessibilityRole="button"
            style={styles.fullscreenCloseButton}
            onPress={onClose}
          >
            <Ionicons color="#ffffff" name="close-outline" size={26} />
          </Pressable>
        </View>
        <View style={styles.fullscreenMedia}>
          <NewsFeaturedMedia isFullscreen media={media} userId={userId} />
        </View>
      </View>
    </Modal>
  );
}

function replacePositionTokens(template: string, current: number, total: number): string {
  return template.replace("{current}", String(current)).replace("{total}", String(total));
}

export const DashboardNewsBoard = memo(function DashboardNewsBoard({
  activeCategory,
  activeIndex,
  copy,
  error,
  isConfirmingRead,
  isLoading,
  onConfirmRead,
  onMove,
  onOpenPost,
  onSearchChange,
  onSelectCategory,
  onCategoryTargetMeasure,
  posts,
  searchTerm,
  userId,
  visiblePosts,
}: DashboardNewsBoardProps) {
  const categoryTargetRefs = useRef<Partial<Record<NewsDeskCategory, View | null>>>({});
  const [isFullscreen, setIsFullscreen] = useState(false);

  const categoryCounts = useMemo(
    () =>
      NEWS_CATEGORY_FILTERS.reduce<Record<NewsDeskCategory, number>>(
        (counts, category) => ({
          ...counts,
          [category]: posts.filter((post) => resolveNewsDeskCategory(post.category) === category)
            .length,
        }),
        { news: 0, congrats: 0, issues: 0 },
      ),
    [posts],
  );
  const activePost = visiblePosts[activeIndex] ?? null;
  const featuredMedia = activePost ? getFeaturedMedia(activePost) : null;
  const summaryPreview = activePost ? stripDashboardNewsFormatting(activePost.summary) : "";
  const bodyPreview = activePost ? stripDashboardNewsFormatting(activePost.body) : "";
  const articlePreview = bodyPreview || summaryPreview;
  const showDistinctSummary = activePost
    ? isDashboardNewsSummaryDistinct(activePost.summary, activePost.body)
    : false;
  const canGoPrevious = activeIndex > 0;
  const canGoNext = activeIndex < visiblePosts.length - 1;
  const needsReadConfirmation =
    activePost?.readConfirmation?.isRequired && !activePost.readConfirmation.confirmedAt;

  function measureCategoryTarget(category: NewsDeskCategory): void {
    const target = categoryTargetRefs.current[category];

    if (!target || !onCategoryTargetMeasure) return;

    target.measureInWindow((x, y, width, height) => {
      onCategoryTargetMeasure(category, { x, y, width, height });
    });
  }

  return (
    <View style={styles.board}>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {NEWS_CATEGORY_FILTERS.map((category) => {
          const isActive = activeCategory === category;

          return (
            <Pressable
              key={category}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              ref={(target) => {
                categoryTargetRefs.current[category] = target;
              }}
              style={[styles.tab, isActive ? styles.tabActive : null]}
              onLayout={() => measureCategoryTarget(category)}
              onPress={() => onSelectCategory(category)}
            >
              <Text style={[styles.tabLabel, isActive ? styles.tabLabelActive : null]}>
                {copy.newsCategories[category]}
              </Text>
              <Text style={[styles.tabCount, isActive ? styles.tabLabelActive : null]}>
                {categoryCounts[category]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {!isLoading && posts.length > 0 ? (
        <View style={styles.search}>
          <Ionicons color={authControlStyles.colors.ink40} name="search-outline" size={18} />
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={copy.newsSearchPlaceholder}
            placeholderTextColor={authControlStyles.colors.ink40}
            style={styles.searchInput}
            value={searchTerm}
            onChangeText={onSearchChange}
          />
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.state}>
          <ZhaoLoadingIndicator label={copy.loadingNews} />
        </View>
      ) : null}

      {!isLoading && error ? <Text style={styles.stateText}>{error}</Text> : null}

      {!isLoading && !error && posts.length === 0 ? (
        <Text style={styles.stateText}>{copy.emptyNews}</Text>
      ) : null}

      {!isLoading && !error && posts.length > 0 && !activePost ? (
        <Text style={styles.stateText}>{copy.newsNoSearchResult}</Text>
      ) : null}

      {!isLoading && !error && activePost ? (
        <>
          <View style={styles.articleHeader}>
            <View style={styles.articleKickerRow}>
              <Text style={styles.articleKicker}>{copy.newsCategories[activeCategory]}</Text>
              <Text style={styles.visibility}>
                {
                  copy.newsVisibility[
                    activePost.visibility === "management" ? "management" : "public"
                  ]
                }
              </Text>
            </View>
            <Text style={styles.articleTitle}>
              {stripDashboardNewsFormatting(activePost.title)}
            </Text>
            <Text style={styles.articleMeta}>
              {formatDashboardNewsDate(activePost.createdAt)} ·{" "}
              {activePost.authorName || copy.deletedEmployee}
            </Text>
            <View style={styles.articleControls}>
              {activePost.tags.length > 0 ? (
                <View style={styles.tags}>
                  {activePost.tags.map((tag) => (
                    <Text key={tag} style={styles.tag}>
                      #{tag}
                    </Text>
                  ))}
                </View>
              ) : null}
              <View style={styles.pager}>
                <Pressable
                  accessibilityLabel={copy.newsPrevious}
                  accessibilityRole="button"
                  disabled={!canGoPrevious}
                  style={[styles.pagerButton, !canGoPrevious ? styles.pagerDisabled : null]}
                  onPress={() => onMove("previous")}
                >
                  <Ionicons
                    color={authControlStyles.colors.red}
                    name="arrow-back-outline"
                    size={18}
                  />
                </Pressable>
                <Text style={styles.pagerPosition}>
                  {replacePositionTokens(copy.newsPosition, activeIndex + 1, visiblePosts.length)}
                </Text>
                <Pressable
                  accessibilityLabel={copy.newsNext}
                  accessibilityRole="button"
                  disabled={!canGoNext}
                  style={[styles.pagerButton, !canGoNext ? styles.pagerDisabled : null]}
                  onPress={() => onMove("next")}
                >
                  <Ionicons
                    color={authControlStyles.colors.red}
                    name="arrow-forward-outline"
                    size={18}
                  />
                </Pressable>
              </View>
            </View>
          </View>

          <View style={styles.featureMedia}>
            <NewsFeaturedMedia
              key={`${activePost.id}-${featuredMedia?.src || "fallback"}`}
              media={featuredMedia}
              userId={userId}
            />
            {featuredMedia ? (
              <Pressable
                accessibilityLabel={copy.newsViewFullscreen}
                accessibilityRole="button"
                style={styles.featureFullscreenButton}
                onPress={() => setIsFullscreen(true)}
              >
                <Ionicons color="#ffffff" name="scan-outline" size={30} />
              </Pressable>
            ) : null}
          </View>

          <NewsFullscreenModal
            copy={copy}
            media={featuredMedia}
            visible={isFullscreen}
            userId={userId}
            onClose={() => setIsFullscreen(false)}
          />

          <View style={styles.articleContent}>
            <Pressable
              accessibilityHint={copy.newsReadMore}
              accessibilityRole="button"
              delayLongPress={500}
              style={styles.articleOpenArea}
              onLongPress={() => onOpenPost(activePost)}
            >
              {showDistinctSummary ? (
                <Text style={styles.articleSummary}>{summaryPreview}</Text>
              ) : null}
              <Text
                style={[
                  styles.articleBody,
                  showDistinctSummary ? styles.articleBodyWithSummary : null,
                ]}
              >
                {articlePreview}
              </Text>
            </Pressable>
            <View style={styles.articleFooter}>
              <Text style={styles.articleStore}>{activePost.restaurantName || "-"}</Text>
              {needsReadConfirmation ? (
                <Pressable
                  accessibilityLabel={copy.newsConfirmRead}
                  accessibilityRole="button"
                  disabled={isConfirmingRead}
                  style={[
                    styles.readConfirmationButton,
                    isConfirmingRead ? styles.readConfirmationButtonDisabled : null,
                  ]}
                  onPress={() => onConfirmRead(activePost.id)}
                >
                  <Text style={styles.readConfirmationButtonText}>{copy.newsConfirmRead}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </>
      ) : null}
    </View>
  );
});
