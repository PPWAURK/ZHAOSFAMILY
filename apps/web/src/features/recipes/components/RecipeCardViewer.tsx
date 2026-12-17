"use client";

import { useCallback, useEffect, useState } from "react";
import type { RecipeCardPage } from "@zhao/types";
import { adjacentCards, cardTitle, pageLabel, type RecipeCardLanguage } from "@zhao/utils";
import { RECIPE_CARD_COPY } from "@/features/recipes/constants/recipe-card-copy";
import styles from "@/features/recipes/recipe-card-library.module.css";
import { fetchRecipeCardPdfUrl } from "@/features/recipes/services/recipesApi";
import PdfCanvasViewer from "@/shared/components/PdfCanvasViewer";

type RecipeCardViewerProps = {
  cards: readonly RecipeCardPage[];
  cardId: number;
  language: RecipeCardLanguage;
  /** Shown faintly over the card so screenshots can be traced. */
  watermarkLabel: string;
  onChange: (cardId: number) => void;
  onClose: () => void;
};

const ZOOM_STEPS = [1, 1.5, 2, 3, 4] as const;

type PdfState = { status: "loading" } | { status: "ready"; url: string } | { status: "error" };

/** Full-screen viewer that pages through the cards of one list. */
export default function RecipeCardViewer({
  cards,
  cardId,
  language,
  watermarkLabel,
  onChange,
  onClose,
}: RecipeCardViewerProps) {
  const copy = RECIPE_CARD_COPY[language];
  const card = cards.find((item) => item.id === cardId) ?? null;
  const adjacent = card ? adjacentCards(cards, card.id) : null;
  const previousId = adjacent?.previous?.id ?? null;
  const nextId = adjacent?.next?.id ?? null;
  const [pdf, setPdf] = useState<PdfState>({ status: "loading" });
  const [zoomIndex, setZoomIndex] = useState(0);
  const zoom = ZOOM_STEPS[zoomIndex] ?? 1;
  const zoomIn = useCallback(
    () => setZoomIndex((index) => Math.min(index + 1, ZOOM_STEPS.length - 1)),
    [],
  );
  const zoomOut = useCallback(() => setZoomIndex((index) => Math.max(index - 1, 0)), []);
  const resetZoom = useCallback(() => setZoomIndex(0), []);

  useEffect(() => {
    setZoomIndex(0);
  }, [cardId]);

  useEffect(() => {
    let isCancelled = false;
    let objectUrl: string | null = null;
    setPdf({ status: "loading" });

    fetchRecipeCardPdfUrl(cardId)
      .then((url) => {
        if (isCancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setPdf({ status: "ready", url });
      })
      .catch(() => {
        if (!isCancelled) setPdf({ status: "error" });
      });

    return () => {
      isCancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [cardId]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "+" || event.key === "=") zoomIn();
      if (event.key === "-") zoomOut();
      if (event.key === "0") resetZoom();
      if (event.key === "ArrowLeft" && previousId !== null) onChange(previousId);
      if (event.key === "ArrowRight" && nextId !== null) onChange(nextId);
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [previousId, nextId, onChange, onClose, zoomIn, zoomOut, resetZoom]);

  if (!card) return null;

  return (
    <div
      className={styles.viewer}
      role="dialog"
      aria-modal="true"
      aria-label={cardTitle(card, language)}
    >
      <header className={styles.viewerHeader}>
        <div className={styles.viewerTitles}>
          <h2>{cardTitle(card, language)}</h2>
          <p className={styles.meta}>
            {[pageLabel(card.sourcePage, language), copy.zoomHint].filter(Boolean).join(" · ")}
          </p>
        </div>
        <button
          type="button"
          className={styles.closeButton}
          onClick={onClose}
          aria-label={copy.close}
        >
          ×
        </button>
      </header>

      <div className={styles.viewerStage}>
        {pdf.status === "loading" ? <p className={styles.state}>{copy.openLoading}</p> : null}
        {pdf.status === "error" ? <p className={styles.state}>{copy.openError}</p> : null}
        {pdf.status === "ready" ? (
          <div className={styles.watermarked} onContextMenu={(event) => event.preventDefault()}>
            <PdfCanvasViewer
              className={styles.pdfViewer}
              errorClassName={styles.pdfViewerError}
              loadingClassName={styles.pdfViewerLoading}
              pagesClassName={styles.pdfViewerPages}
              source={pdf.url}
              fit="page"
              zoom={zoom}
              title={cardTitle(card, language)}
            />
            <div className={styles.watermark} aria-hidden="true">
              <span>{watermarkLabel}</span>
            </div>
          </div>
        ) : null}
      </div>

      {adjacent ? (
        <footer className={styles.viewerBar}>
          <button
            type="button"
            className={styles.navButton}
            disabled={previousId === null}
            onClick={() => previousId !== null && onChange(previousId)}
          >
            ‹ {copy.previous}
          </button>
          <div className={styles.zoomControls}>
            <button
              type="button"
              className={styles.zoomButton}
              onClick={zoomOut}
              disabled={zoomIndex === 0}
              aria-label={copy.zoomOut}
            >
              −
            </button>
            <button
              type="button"
              className={styles.zoomValue}
              onClick={resetZoom}
              disabled={zoomIndex === 0}
              aria-label={copy.zoomReset}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              className={styles.zoomButton}
              onClick={zoomIn}
              disabled={zoomIndex === ZOOM_STEPS.length - 1}
              aria-label={copy.zoomIn}
            >
              +
            </button>
          </div>
          <span className={styles.meta}>
            {adjacent.position} / {adjacent.total}
          </span>
          <button
            type="button"
            className={styles.navButton}
            disabled={nextId === null}
            onClick={() => nextId !== null && onChange(nextId)}
          >
            {copy.next} ›
          </button>
        </footer>
      ) : null}
    </div>
  );
}
