/**
 * InsightAnalysisPage.tsx – Halaman Analitik Agronomi, Grafik Distribusi 5 Kelas CBAM & Rekomendasi Panen
 */

import type { CSSProperties } from "react";
import { ClassChart } from "../components/ClassChart";
import { HarvestRecommendation } from "../components/HarvestRecommendation";
import {
  ActivityIcon,
  ClockIcon,
  DownloadIcon,
  PrinterIcon,
  SproutIcon,
} from "../components/icons";
import { formatDuration, type SessionSummary } from "../hooks/useSessionSummary";
import type { DetectionRecord } from "../hooks/useUAVStream";
import { CBAM_CLASSES, getLabelInfo } from "../utils/labels";
import styles from "./InsightAnalysisPage.module.css";

interface Props {
  summary: SessionSummary;
  durationSec: number;
  apiAvailable: boolean;
  history: DetectionRecord[];
  onDownloadCsv: () => void;
  onOpenPdf: () => void;
}

export function InsightAnalysisPage({
  summary,
  durationSec,
  apiAvailable,
  history,
  onDownloadCsv,
  onOpenPdf,
}: Props) {
  const counts = summary.class_counts;
  const uniqueCounts = summary.unique_class_counts ?? counts;

  const fruitTotal =
    (counts.Ripe ?? 0) +
    (counts.Underripe ?? 0) +
    (counts.Unripe ?? 0) +
    (counts.Abnormal ?? 0);

  const ripeCount = counts.Ripe ?? 0;
  const underripeCount = counts.Underripe ?? 0;
  const abnormalCount = counts.Abnormal ?? 0;

  const hri = Math.max(0, Math.min(100, summary.harvest_readiness_index || 0));
  const rawTotal = summary.total_detections;
  const uniqueTotal = summary.unique_detections ?? rawTotal;

  const dedupSavingsPct =
    rawTotal > 0 ? Math.max(0, ((rawTotal - uniqueTotal) / rawTotal) * 100) : 0;

  const underripeSharePct = fruitTotal > 0 ? (underripeCount / fruitTotal) * 100 : 0;
  const abnormalSharePct = fruitTotal > 0 ? (abnormalCount / fruitTotal) * 100 : 0;

  return (
    <div className={styles.page}>
      {/* Strip Konteks Sesi & Ekspor (Ringkas tanpa kotak putih ganda) */}
      <div className={styles.contextStrip} role="region" aria-label="Konteks Sesi Analitik">
        <div className={styles.metaGroup}>
          {summary.session_id && (
            <span className={styles.metaPill}>
              Sesi: <strong>{summary.session_id}</strong>
            </span>
          )}
          <span className={styles.metaPill}>
            <ClockIcon size={13} aria-hidden="true" />
            Durasi: <strong>{formatDuration(durationSec)}</strong>
          </span>
          <span className={styles.metaPill}>
            <ActivityIcon size={13} aria-hidden="true" />
            Frame: <strong>{summary.total_frames.toLocaleString("id-ID")}</strong>
          </span>
          <span className={styles.metaPill}>
            TBS Unik: <strong>{uniqueTotal.toLocaleString("id-ID")}</strong>
          </span>
          {!apiAvailable && (
            <span
              className={styles.metaPill}
              style={{
                background: "var(--accent-harvest-bg)",
                borderColor: "var(--accent-harvest-border)",
                color: "var(--accent-harvest)",
              }}
            >
              API Offline
            </span>
          )}
        </div>

        <div className={styles.exportGroup}>
          <button
            type="button"
            className={styles.exportBtn}
            onClick={onDownloadCsv}
            title="Unduh CSV rekapitulasi dan deteksi"
          >
            <DownloadIcon size={14} aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            className={`${styles.exportBtn} ${styles.primaryExport}`}
            onClick={onOpenPdf}
            title="Cetak laporan analisis ke PDF"
          >
            <PrinterIcon size={14} aria-hidden="true" />
            <span>Laporan PDF</span>
          </button>
        </div>
      </div>

      {/* Grid Grafik Distribusi & Rekomendasi Panen (align-items: start) */}
      <div className={styles.analyticsGrid}>
        <ClassChart
          classCounts={summary.class_counts}
          totalDetections={summary.total_detections}
          history={history}
        />
        <HarvestRecommendation hri={hri} ripeCount={ripeCount} fruitTotal={fruitTotal} />
      </div>

      {/* 4 Kolom Insight Agronomi & Tracking (Hairline Strip) */}
      <div className={styles.insightsGrid} role="region" aria-label="Metrik Insight Agronomi">
        <div className={styles.insightCard} style={{ "--card-color": "#15803d" } as CSSProperties}>
          <span className={styles.insightLabel}>Harvest Readiness Index</span>
          <span className={styles.insightVal} style={{ color: "#15803d" }}>
            {hri.toFixed(1)}%
          </span>
          <p className={styles.insightDesc}>
            Rasio buah matang (Ripe) terhadap seluruh buah non-bunga yang terdeteksi.
          </p>
        </div>

        <div className={styles.insightCard} style={{ "--card-color": "#0369A1" } as CSSProperties}>
          <span className={styles.insightLabel}>Efisiensi Deduplikasi</span>
          <span className={styles.insightVal} style={{ color: "#0369A1" }}>
            {dedupSavingsPct.toFixed(1)}%
          </span>
          <p className={styles.insightDesc}>
            {uniqueTotal.toLocaleString("id-ID")} TBS unik dari{" "}
            {rawTotal.toLocaleString("id-ID")} deteksi mentah (Object Tracking).
          </p>
        </div>

        <div className={styles.insightCard} style={{ "--card-color": "#B45309" } as CSSProperties}>
          <span className={styles.insightLabel}>Potensi Panen Berikutnya</span>
          <span className={styles.insightVal} style={{ color: "#B45309" }}>
            {underripeSharePct.toFixed(1)}%
          </span>
          <p className={styles.insightDesc}>
            {underripeCount.toLocaleString("id-ID")} tandan Mengkal (Underripe) siap dipanen pada
            rotasi mendatang.
          </p>
        </div>

        <div className={styles.insightCard} style={{ "--card-color": "#6b7280" } as CSSProperties}>
          <span className={styles.insightLabel}>Tingkat Abnormalitas</span>
          <span className={styles.insightVal} style={{ color: "#475569" }}>
            {abnormalSharePct.toFixed(1)}%
          </span>
          <p className={styles.insightDesc}>
            {abnormalCount.toLocaleString("id-ID")} buah Abnormal ·{" "}
            {(counts.Flower ?? 0).toLocaleString("id-ID")} fase Bunga teramati.
          </p>
        </div>
      </div>

      {/* Rincian Detail 5 Kelas Model YOLO11s-CBAM-WIoU (Tanpa double-border box) */}
      <section className={styles.classSection} aria-label="Rincian 5 Kelas Deteksi CBAM">
        <div className={styles.sectionHeader}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <SproutIcon size={18} style={{ color: "var(--brand-primary)" }} aria-hidden="true" />
            <div>
              <h3 className={styles.sectionTitle}>Rincian 5 Kelas Deteksi (YOLO11s-CBAM-WIoU)</h3>
              <p className={styles.sectionSub}>
                Klasifikasi kematangan tandan buah segar (TBS) &amp; perbandingan deteksi unik vs mentah
              </p>
            </div>
          </div>
        </div>

        <div className={styles.classGrid}>
          {CBAM_CLASSES.map((cls) => {
            const meta = getLabelInfo(cls);
            const rawCount = counts[cls] ?? 0;
            const uniqCount = uniqueCounts[cls] ?? rawCount;
            const sharePct = rawTotal > 0 ? (rawCount / rawTotal) * 100 : 0;

            return (
              <div
                key={cls}
                className={styles.classCard}
                style={{ "--class-accent": meta.color } as CSSProperties}
              >
                <div className={styles.classNameRow}>
                  <span className={styles.dot} style={{ background: meta.color }} />
                  <span className={styles.classKey}>{meta.key}</span>
                </div>

                <span
                  className={styles.classBadge}
                  style={{
                    background: meta.badge.bg,
                    color: meta.badge.text,
                    borderColor: meta.badge.border,
                  }}
                >
                  {meta.labelId}
                </span>

                <p className={styles.classDesc}>{meta.description}</p>

                <div className={styles.classFooter}>
                  <div className={styles.classNumbers}>
                    <span className={styles.bigNum}>{rawCount.toLocaleString("id-ID")}</span>
                    <span className={styles.pctNum}>{sharePct.toFixed(1)}%</span>
                  </div>
                  <span className={styles.uniqueSub}>
                    Unik: {uniqCount.toLocaleString("id-ID")} TBS
                  </span>
                  {rawTotal > 0 && (
                    <div className={styles.progressTrack}>
                      <div
                        className={styles.progressFill}
                        style={{
                          width: `${Math.min(100, sharePct)}%`,
                          background: meta.color,
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
