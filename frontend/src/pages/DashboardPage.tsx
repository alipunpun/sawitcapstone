/**
 * DashboardPage.tsx – Halaman Ringkasan Eksekutif & Overview Operasional UAV
 */

import type { CSSProperties } from "react";
import { StatsCards } from "../components/StatsCards";
import { VideoStream } from "../components/VideoStream";
import {
  ActivityIcon,
  ArrowRightIcon,
  ClockIcon,
  DatabaseIcon,
  LayersIcon,
  PlayIcon,
  SproutIcon,
  SquareIcon,
  VideoIcon,
} from "../components/icons";
import {
  formatDuration,
  getReadinessStatus,
  type SessionSummary,
} from "../hooks/useSessionSummary";
import type { Detection, DetectionRecord, Stats } from "../hooks/useUAVStream";
import type { PageId } from "../types/navigation";
import { CBAM_CLASSES, getLabelColor, getLabelInfo } from "../utils/labels";
import styles from "./DashboardPage.module.css";

interface Props {
  stats: Stats;
  frameDataUrl: string | null;
  detections: Detection[];
  detectionHistory: DetectionRecord[];
  showOverlay: boolean;
  onToggleOverlay: (val: boolean) => void;
  summary: SessionSummary;
  durationSec: number;
  apiAvailable: boolean;
  isMutatingSession: boolean;
  onStartSession: () => void;
  onEndSession: () => void;
  onNavigate: (page: PageId) => void;
}

export function DashboardPage({
  stats,
  frameDataUrl,
  detections,
  detectionHistory,
  showOverlay,
  onToggleOverlay,
  summary,
  durationSec,
  apiAvailable,
  isMutatingSession,
  onStartSession,
  onEndSession,
  onNavigate,
}: Props) {
  const counts = summary.class_counts;
  const fruitTotal =
    (counts.Ripe ?? 0) +
    (counts.Underripe ?? 0) +
    (counts.Unripe ?? 0) +
    (counts.Abnormal ?? 0);
  const hri = Math.max(0, Math.min(100, summary.harvest_readiness_index || 0));
  const readiness = getReadinessStatus(hri, fruitTotal);

  const frameClassCounts = detections.reduce<Record<string, number>>((acc, d) => {
    acc[d.label] = (acc[d.label] ?? 0) + 1;
    return acc;
  }, {});

  const recentFrames = detectionHistory.slice(0, 5);

  return (
    <div className={styles.page}>
      {/* Baris 1: 4 Kartu Metrik Utama */}
      <StatsCards stats={stats} />

      {/* Baris 2: Bento Grid (Pratinjau Live Feed + Ringkasan Kesiapan Panen) */}
      <div className={styles.bentoGrid}>
        {/* Kiri: Pratinjau Video Stream */}
        <section className={styles.card} aria-label="Pratinjau Video Stream UAV">
          <div className={styles.cardHeader}>
            <div className={styles.cardTitleGroup}>
              <div className={styles.iconBox}>
                <VideoIcon size={18} aria-hidden="true" />
              </div>
              <div>
                <h2 className={styles.cardTitle}>Pratinjau Feed Kamera UAV</h2>
                <p className={styles.cardSub}>Tampilan ringkas stream optik & deteksi aktif</p>
              </div>
            </div>

            <div className={styles.headerActions}>
              <button
                type="button"
                className={`${styles.miniToggle} ${showOverlay ? styles.miniToggleActive : ""}`}
                onClick={() => onToggleOverlay(!showOverlay)}
                title="Aktifkan/nonaktifkan overlay bounding box"
              >
                <LayersIcon size={14} aria-hidden="true" />
                <span>{showOverlay ? "Overlay: ON" : "Overlay: OFF"}</span>
              </button>
              <button
                type="button"
                className={styles.navLinkBtn}
                onClick={() => onNavigate("stream")}
              >
                <span>Buka Video Stream</span>
                <ArrowRightIcon size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          <VideoStream
            frameDataUrl={frameDataUrl}
            detections={detections}
            showOverlay={showOverlay}
            compact
          />

          <div className={styles.frameMetaStrip}>
            <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)", fontWeight: 600 }}>
              Deteksi frame aktif:{" "}
              <strong style={{ fontFamily: "var(--font-mono)", color: "var(--green-deep)" }}>
                {detections.length} objek
              </strong>
            </span>
            <div className={styles.tagRow}>
              {Object.entries(frameClassCounts).map(([label, count]) => (
                <span key={label} className={styles.classTag}>
                  <span
                    className={styles.tagDot}
                    style={{ background: getLabelColor(label) }}
                  />
                  <span>
                    {label}: {count}
                  </span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Kanan: Ringkasan Sesi & Harvest Readiness Index */}
        <section className={styles.card} aria-label="Ringkasan Kesiapan Panen">
          <div className={styles.cardHeader}>
            <div className={styles.cardTitleGroup}>
              <div className={styles.iconBox}>
                <SproutIcon size={18} aria-hidden="true" />
              </div>
              <div>
                <h2 className={styles.cardTitle}>Ringkasan Kesiapan Panen</h2>
                <p className={styles.cardSub}>Agregasi sesi berjalan & indeks panen (HRI)</p>
              </div>
            </div>

            <button
              type="button"
              className={styles.navLinkBtn}
              onClick={() => onNavigate("insights")}
            >
              <span>Insight Analysis</span>
              <ArrowRightIcon size={14} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.sessionPills}>
            {summary.session_id && (
              <span className={styles.metaPill}>
                ID: <strong>{summary.session_id}</strong>
              </span>
            )}
            <span className={styles.metaPill}>
              <ClockIcon size={12} aria-hidden="true" />
              Durasi: <strong>{formatDuration(durationSec)}</strong>
            </span>
            <span className={styles.metaPill}>
              <ActivityIcon size={12} aria-hidden="true" />
              TBS Unik:{" "}
              <strong>
                {(summary.unique_detections ?? summary.total_detections).toLocaleString("id-ID")}
              </strong>
            </span>
            {!apiAvailable && <span className={styles.offlineBadge}>API Offline</span>}
          </div>

          <div className={styles.hriBox}>
            <div className={styles.hriTop}>
              <div>
                <span className={styles.hriLabel}>Harvest Readiness Index (HRI)</span>
                <div className={styles.hriValueRow}>
                  <span className={styles.hriValue}>{hri.toFixed(1)}%</span>
                  <span className={styles.hriFraction}>
                    ({counts.Ripe ?? 0} matang / {fruitTotal} total buah)
                  </span>
                </div>
              </div>
              <span className={`${styles.statusBadge} ${styles[readiness.tone]}`}>
                {readiness.label}
              </span>
            </div>

            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-valuenow={Math.round(hri)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={styles.progressFill}
                style={{ width: `${hri}%`, background: readiness.barColor }}
              />
            </div>

            <p className={styles.hriHint}>{readiness.hint}</p>
          </div>

          {/* Mini 5-Class Breakdown */}
          <div className={styles.miniClassGrid}>
            {CBAM_CLASSES.map((cls) => {
              const info = getLabelInfo(cls);
              const count = counts[cls] ?? 0;
              return (
                <div
                  key={cls}
                  className={styles.miniClassItem}
                  style={{ "--cls-color": info.color } as CSSProperties}
                >
                  <span className={styles.miniClassName} title={info.labelId}>
                    {info.key}
                  </span>
                  <span className={styles.miniClassCount}>
                    {count.toLocaleString("id-ID")}
                  </span>
                </div>
              );
            })}
          </div>

          <div className={styles.sessionActions}>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={onStartSession}
              disabled={isMutatingSession}
            >
              <PlayIcon size={13} aria-hidden="true" />
              <span>Mulai Sesi Baru</span>
            </button>
            <button
              type="button"
              className={styles.btnWarn}
              onClick={onEndSession}
              disabled={isMutatingSession}
            >
              <SquareIcon size={13} aria-hidden="true" />
              <span>Selesaikan Sesi</span>
            </button>
          </div>
        </section>
      </div>

      {/* Baris 3: Ringkasan Aktivitas Deteksi Terbaru */}
      <section className={styles.card} aria-label="Aktivitas Deteksi Terbaru">
        <div className={styles.cardHeader}>
          <div className={styles.cardTitleGroup}>
            <div className={styles.iconBox}>
              <DatabaseIcon size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 className={styles.cardTitle}>Aktivitas Deteksi Terkini</h2>
              <p className={styles.cardSub}>Menampilkan 5 frame deteksi terakhir yang masuk</p>
            </div>
          </div>

          <button
            type="button"
            className={styles.navLinkBtn}
            onClick={() => onNavigate("database")}
          >
            <span>Lihat Semua di Database</span>
            <ArrowRightIcon size={14} aria-hidden="true" />
          </button>
        </div>

        {recentFrames.length === 0 ? (
          <div className={styles.emptyBox}>
            Belum ada frame deteksi diterima pada sesi browser ini. Aktifkan stream UAV atau
            simulator kamera di halaman <strong>Video Stream Source</strong>.
          </div>
        ) : (
          <div className={styles.recentTableWrap}>
            <table className={styles.recentTable}>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Frame ID</th>
                  <th>Objek</th>
                  <th>Kelas Terdeteksi</th>
                  <th>Latensi</th>
                </tr>
              </thead>
              <tbody>
                {recentFrames.map((rec, idx) => {
                  const classMap: Record<string, number> = {};
                  for (const d of rec.detections) {
                    classMap[d.label] = (classMap[d.label] ?? 0) + 1;
                  }
                  const timeStr = new Date(rec.received_at).toLocaleTimeString("id-ID");
                  return (
                    <tr key={`${rec.frame_id}-${idx}`}>
                      <td style={{ fontFamily: "var(--font-mono)" }}>{timeStr}</td>
                      <td>
                        <code style={{ color: "var(--green-primary)" }}>{rec.frame_id}</code>
                      </td>
                      <td style={{ fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                        {rec.detections.length}
                      </td>
                      <td>
                        {Object.keys(classMap).length === 0 ? (
                          <span style={{ color: "var(--text-muted)", fontStyle: "italic" }}>
                            Nihil
                          </span>
                        ) : (
                          <div className={styles.tagRow}>
                            {Object.entries(classMap).map(([label, count]) => (
                              <span key={label} className={styles.classTag}>
                                <span
                                  className={styles.tagDot}
                                  style={{ background: getLabelColor(label) }}
                                />
                                {label} ({count})
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td style={{ fontFamily: "var(--font-mono)" }}>
                        {rec.latency_ms > 0 ? `${rec.latency_ms.toFixed(1)} ms` : "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
