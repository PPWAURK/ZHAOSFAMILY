"use client";

import { useCallback, useEffect, useState } from "react";
import Cropper from "react-easy-crop";

import styles from "@/features/dashboard/dashboard-cover-crop.module.css";
import {
  COVER_ASPECT_RATIO,
  cropImageToCoverFile,
  type CropArea,
} from "@/features/dashboard/utils/coverCrop";

export type CoverCropLabels = {
  cancel: string;
  confirm: string;
  error: string;
  hint: string;
  title: string;
  useOriginal: string;
  zoom: string;
};

interface DashboardNewsCoverCropDialogProps {
  file: File;
  labels: CoverCropLabels;
  onCancel: () => void;
  onConfirm: (file: File) => void;
  onUseOriginal: (file: File) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.05;

export function DashboardNewsCoverCropDialog({
  file,
  labels,
  onCancel,
  onConfirm,
  onUseOriginal,
}: DashboardNewsCoverCropDialogProps) {
  const [imageUrl, setImageUrl] = useState("");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [area, setArea] = useState<CropArea | null>(null);
  const [isCropping, setIsCropping] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setImageUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") onCancel();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  const handleCropComplete = useCallback((_area: CropArea, pixels: CropArea) => {
    setArea(pixels);
  }, []);

  async function handleConfirm(): Promise<void> {
    if (!area || !imageUrl) return;

    setIsCropping(true);
    setErrorMessage("");
    try {
      onConfirm(await cropImageToCoverFile(file, imageUrl, area));
    } catch {
      setErrorMessage(labels.error);
      setIsCropping(false);
    }
  }

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={labels.title}>
      <section className={styles.panel}>
        <header className={styles.header}>
          <h2>{labels.title}</h2>
          <p>{labels.hint}</p>
        </header>
        <div className={styles.stage}>
          {imageUrl ? (
            <Cropper
              image={imageUrl}
              crop={crop}
              zoom={zoom}
              aspect={COVER_ASPECT_RATIO}
              minZoom={MIN_ZOOM}
              maxZoom={MAX_ZOOM}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={handleCropComplete}
            />
          ) : null}
        </div>
        <label className={styles.zoomRow}>
          <span>{labels.zoom}</span>
          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={ZOOM_STEP}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
          />
        </label>
        {errorMessage ? (
          <p className={styles.error} role="alert">
            {errorMessage}
          </p>
        ) : null}
        <footer className={styles.actions}>
          <button type="button" onClick={onCancel} disabled={isCropping}>
            {labels.cancel}
          </button>
          <button type="button" onClick={() => onUseOriginal(file)} disabled={isCropping}>
            {labels.useOriginal}
          </button>
          <button
            type="button"
            className={styles.primary}
            onClick={() => void handleConfirm()}
            disabled={isCropping || !area}
          >
            {labels.confirm}
          </button>
        </footer>
      </section>
    </div>
  );
}
