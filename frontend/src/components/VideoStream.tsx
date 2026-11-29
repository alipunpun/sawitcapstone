/**
 * VideoStream – Komponen tampilan frame kamera drone UAV & overlay deteksi tandan sawit
 */

import { useEffect, useRef, type ReactNode } from "react";
import type { Detection } from "../hooks/useUAVStream";
import { getLabelColor } from "../utils/labels";
import { RadioIcon } from "./icons";
import styles from "./VideoStream.module.css";

interface Props {
  frameDataUrl: string | null;
  detections: Detection[];
  showOverlay?: boolean;
  compact?: boolean;
  headerActions?: ReactNode;
}

export function VideoStream({
  frameDataUrl,
  detections,
  showOverlay = true,
  compact = false,
  headerActions,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !frameDataUrl) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      if (canvas.width !== img.naturalWidth) canvas.width = img.naturalWidth;
      if (canvas.height !== img.naturalHeight) canvas.height = img.naturalHeight;

      ctx.drawImage(img, 0, 0);

      if (showOverlay && detections.length > 0) {
        for (const det of detections) {
          const color = getLabelColor(det.label);

          ctx.strokeStyle = color;
          ctx.lineWidth = 3;
          ctx.strokeRect(det.x, det.y, det.w, det.h);

          const bracketLen = Math.min(14, det.w / 4, det.h / 4);
          ctx.lineWidth = 4.5;

          ctx.beginPath();
          ctx.moveTo(det.x, det.y + bracketLen);
          ctx.lineTo(det.x, det.y);
          ctx.lineTo(det.x + bracketLen, det.y);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(det.x + det.w, det.y + det.h - bracketLen);
          ctx.lineTo(det.x + det.w, det.y + det.h);
          ctx.lineTo(det.x + det.w - bracketLen, det.y + det.h);
          ctx.stroke();

          const trackPrefix = det.track_id ? `${det.track_id} · ` : "";
          const dupIndicator = det.is_duplicate ? " (dup)" : "";
          const label = `${trackPrefix}${det.label} ${(det.confidence * 100).toFixed(0)}%${dupIndicator}`;
          ctx.font = "600 12px 'IBM Plex Sans', sans-serif";
          const textMetrics = ctx.measureText(label);
          const textW = textMetrics.width + 14;
          const textH = 22;
          const pillY = Math.max(0, det.y - textH - 3);

          ctx.fillStyle = color;
          ctx.fillRect(det.x, pillY, textW, textH);

          ctx.strokeStyle = det.is_duplicate ? "#fef08a" : "#ffffff";
          ctx.lineWidth = 1;
          ctx.strokeRect(det.x, pillY, textW, textH);

          ctx.fillStyle = "#ffffff";
          ctx.fillText(label, det.x + 7, pillY + 16);
        }
      }
    };
    img.src = frameDataUrl;
    imgRef.current = img;
  }, [frameDataUrl, detections, showOverlay]);

  return (
    <div className={styles.container} role="region" aria-label="Kamera Pengawasan Drone">
      <div className={styles.topBar}>
        <div className={styles.streamInfo}>
          <span className={`${styles.liveTag} ${frameDataUrl ? "" : styles.standbyTag}`}>
            <span className={styles.liveDot} />
            {frameDataUrl ? "LIVE" : "SIAGA"}
          </span>
          <span className={styles.feedTitle}>Feed Kamera Optik Drone</span>
          <span className={styles.detBadge}>{detections.length} Tandan</span>
        </div>

        {headerActions && <div className={styles.headerActions}>{headerActions}</div>}
      </div>

      <div className={`${styles.viewport} ${compact ? styles.viewportCompact : ""}`}>
        {frameDataUrl ? (
          <>
            <div className={styles.cornerTL} aria-hidden="true" />
            <div className={styles.cornerTR} aria-hidden="true" />
            <div className={styles.cornerBL} aria-hidden="true" />
            <div className={styles.cornerBR} aria-hidden="true" />
            <canvas ref={canvasRef} className={styles.canvas} />
          </>
        ) : (
          <div className={`${styles.placeholder} ${compact ? styles.placeholderCompact : ""}`}>
            <div className={styles.radarRing}>
              <RadioIcon size={compact ? 26 : 32} />
            </div>
            <div className={styles.placeholderText}>
              <span className={styles.placeholderTitle}>Menunggu Sinyal Kamera Drone...</span>
              <span className={styles.placeholderSub}>
                Alirkan video UAV ke <code className={styles.inlineCode}>/ws/stream</code> atau
                aktifkan Webcam Simulator di halaman Video Stream Source.
              </span>
            </div>
          </div>
        )}
      </div>

      <div className={styles.bottomStrip}>
        <div className={styles.bottomMetrics}>
          <span className={styles.bottomItem}>
            Sensor: <strong>Optical RGB Telemetry</strong>
          </span>
          <span className={styles.bottomItem}>
            Resolusi: <strong>640×480 HD</strong>
          </span>
        </div>
        <span>YOLO11s-CBAM-WIoU Pipeline</span>
      </div>
    </div>
  );
}
