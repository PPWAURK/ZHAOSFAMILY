import { useState } from "react";

import { getFeaturedMedia } from "@/features/dashboard/components/dashboardNewsHelpers";
import type { FeaturedMedia } from "@/features/dashboard/components/dashboardNewsHelpers";
import type { DashboardNewsPost } from "@/features/dashboard/types/dashboardNews";
import styles from "@/features/dashboard/dashboard-page.module.css";
import PdfCanvasViewer from "@/shared/components/PdfCanvasViewer";
import { useMediaUrl } from "@/shared/hooks/useMediaUrl";

type AttachmentMedia = Extract<FeaturedMedia, { kind: "attachment" }>;

export function FullscreenIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M8 3H4a1 1 0 0 0-1 1v4M16 3h4a1 1 0 0 1 1 1v4M21 16v4a1 1 0 0 1-1 1h-4M3 16v4a1 1 0 0 0 1 1h4" />
    </svg>
  );
}

function DashboardNewsPdfViewer({
  isFullscreen = false,
  source,
  title,
}: {
  isFullscreen?: boolean;
  source: string;
  title: string;
}) {
  return (
    <PdfCanvasViewer
      className={isFullscreen ? styles.newsFullscreenPdfViewer : styles.newsFeaturePdfViewer}
      errorClassName={styles.newsPdfError}
      loadingClassName={styles.newsPdfLoading}
      pagesClassName={styles.newsPdfPages}
      source={source}
      title={title}
    />
  );
}

function NewsMediaFallback({ isFullscreen = false }: { isFullscreen?: boolean }) {
  return (
    <div
      className={isFullscreen ? styles.newsFullscreenFallback : styles.newsMediaFallback}
      aria-hidden="true"
    >
      <img src="/images/title-frames/zhao-seal.png" alt="" />
      <span>ZHAO&apos;S FAMILY</span>
    </div>
  );
}

function SignedAttachmentMedia({
  isFullscreen = false,
  media,
}: {
  isFullscreen?: boolean;
  media: AttachmentMedia;
}) {
  const { url } = useMediaUrl(media.objectKey);
  const [signedUrlFailed, setSignedUrlFailed] = useState(false);
  const [legacyImageFailed, setLegacyImageFailed] = useState(false);
  const source = !signedUrlFailed && url ? url : media.href;

  if (!source || legacyImageFailed) {
    return <NewsMediaFallback isFullscreen={isFullscreen} />;
  }

  function handleMediaError() {
    if (!signedUrlFailed && url) {
      setSignedUrlFailed(true);
      return;
    }

    setLegacyImageFailed(true);
  }

  if (media.mediaKind === "video") {
    return (
      <video
        className={isFullscreen ? styles.newsFullscreenVideo : styles.newsFeatureVideo}
        controls
        preload="metadata"
        onError={handleMediaError}
      >
        <source src={source} />
      </video>
    );
  }

  if (media.mediaKind === "pdf") {
    return <DashboardNewsPdfViewer isFullscreen={isFullscreen} source={source} title={media.alt} />;
  }

  return (
    <img
      src={source}
      alt={media.alt}
      className={isFullscreen ? styles.newsFullscreenImage : styles.newsFeatureImage}
      onError={handleMediaError}
    />
  );
}

export function FeaturedNewsMedia({
  isFullscreen = false,
  post,
}: {
  isFullscreen?: boolean;
  post: DashboardNewsPost;
}) {
  const media = getFeaturedMedia(post);
  const [bodyImageFailed, setBodyImageFailed] = useState(false);

  if (!media || bodyImageFailed) {
    return <NewsMediaFallback isFullscreen={isFullscreen} />;
  }

  if (media.kind === "attachment") {
    return <SignedAttachmentMedia isFullscreen={isFullscreen} media={media} />;
  }

  return (
    <img
      src={media.src}
      alt={media.alt}
      className={isFullscreen ? styles.newsFullscreenImage : styles.newsFeatureImage}
      loading="lazy"
      onError={() => setBodyImageFailed(true)}
    />
  );
}

export function NewsFullscreenOverlay({
  copy,
  onClose,
  post,
}: {
  copy: { reader: { close: string } };
  onClose: () => void;
  post: DashboardNewsPost;
}) {
  const title = getFeaturedMedia(post)?.alt || post.title;
  const titleId = `dashboard-news-fullscreen-${post.id}`;

  return (
    <div
      className={styles.newsFullscreenOverlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <section className={styles.newsFullscreenPanel} tabIndex={-1}>
        <header className={styles.newsFullscreenHeader}>
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className={styles.newsFullscreenClose}
            aria-label={copy.reader.close}
            autoFocus
            onClick={onClose}
          >
            ×
          </button>
        </header>
        <div className={styles.newsFullscreenMedia}>
          <FeaturedNewsMedia isFullscreen post={post} />
        </div>
      </section>
    </div>
  );
}
