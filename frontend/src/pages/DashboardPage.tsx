/**
 * DashboardPage.tsx – Halaman Ringkasan Eksekutif & Overview Operasional UAV
 */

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
  const totalSummaryDetections = summary.total_detections;

  return (
    <div className={styles.page}>
      {/* Baris 1: Telemetry Strip 4-Kolom Terintegrasi */}
      <StatsCards stats={stats} />

      {/* Baris 2: Bento Grid 7:5 (Live Feed Preview tanpa double header + Kesiapan Panen HRI) */}
      <div className={styles.bentoGrid}>
        {/* Kiri: Langsung VideoStream dengan kontrol terintegrasi di topBar-nya */}
        <div className={styles.videoCol}>
          <VideoStream
            frameDataUrl={frameDataUrl}
            detections={detections}
            showOverlay={showOverlay}
            compact
            headerActions={
              <>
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
                  <span>Stream Source</span>
                  <ArrowRightIcon size={14} aria-hidden="true" />
                </button>
              </>
            }
          />

          {Object.keys(frameClassCounts).length > 0 && (
            <div className={styles.frameTagsBar}>
              <span className={styles.frameTagsLabel}>Deteksi Aktif:</span>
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
          )}
        </div>

        {/* Kanan: Panel Keputusan Kesiapan Panen (HRI) & Komposisi 5 Kelas */}
        <section className={styles.panel} aria-label="Ringkasan Kesiapan Panen">
          <div className={styles.panelHeader}>
            <div className={styles.panelTitleGroup}>
              <div className={styles.iconBox}>
                <SproutIcon size={17} aria-hidden="true" />
              </div>
              <div>
                <h2 className={styles.panelTitle}>Kesiapan Panen (HRI)</h2>
                <p className={styles.panelSub}>Agregasi sesi aktif &amp; komposisi kematangan</p>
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
                <span className={styles.hriLabel}>Harvest Readiness Index</span>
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

            <div className={styles.thresholdLegend}>
              <span>0%</span>
              <span>30% Persiapan</span>
              <span>60% Siap Panen</span>
              <span>100%</span>
            </div>

            <p className={styles.hriHint}>{readiness.hint}</p>
          </div>

          {/* Stacked Bar Proporsional & Ledger 5 Kelas CBAM */}
          <div className={styles.compositionBlock}>
            <div className={styles.compositionHeader}>
              <span>Komposisi 5 Kelas CBAM</span>
              <span style={{ fontFamily: "var(--font-mono)" }}>
                {totalSummaryDetections.toLocaleString("id-ID")} total
              </span>
            </div>

            {totalSummaryDetections > 0 && (
              <div className={styles.stackedBar} aria-hidden="true">
                {CBAM_CLASSES.map((cls) => {
                  const count = counts[cls] ?? 0;
                  const pct = (count / totalSummaryDetections) * 100;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={cls}
                      className={styles.stackedSeg}
                      style={{ width: `${pct}%`, background: getLabelColor(cls) }}
                    />
                  );
                })}
              </div>
            )}

            <div className={styles.classLedger}>
              {CBAM_CLASSES.map((cls) => {
                const info = getLabelInfo(cls);
                const count = counts[cls] ?? 0;
                const pct =
                  totalSummaryDetections > 0 ? (count / totalSummaryDetections) * 100 : 0;
                return (
                  <div key={cls} className={styles.ledgerRow}>
                    <div className={styles.ledgerLeft}>
                      <span className={styles.tagDot} style={{ background: info.color }} />
                      <span className={styles.ledgerName}>{info.key}</span>
                      <span className={styles.ledgerSub}>{info.shortLabelId}</span>
                    </div>
                    <div className={styles.ledgerRight}>
                      <span className={styles.ledgerCount}>{count.toLocaleString("id-ID")}</span>
                      <span className={styles.ledgerPct}>{pct.toFixed(1)}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={styles.sessionActions}>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={onStartSession}
              disabled={isMutatingSession}
            >
              <PlayIcon size={13} aria-hidden="true" />
              <span>{summary.session_id ? "Mulai Sesi Baru" : "Mulai Sesi"}</span>
            </button>
            <button
              type="button"
              className={styles.btnWarn}
              onClick={onEndSession}
              disabled={isMutatingSession || !summary.session_id}
              title={!summary.session_id ? "Belum ada sesi aktif" : "Selesaikan sesi saat ini"}
            >
              <SquareIcon size={13} aria-hidden="true" />
              <span>Selesaikan Sesi</span>
            </button>
          </div>
        </section>
      </div>

      {/* Baris 3: Ledger Aktivitas Deteksi Terbaru */}
      <section className={styles.panel} aria-label="Aktivitas Deteksi Terbaru">
        <div className={styles.panelHeader}>
          <div className={styles.panelTitleGroup}>
            <div className={styles.iconBox}>
              <DatabaseIcon size={17} aria-hidden="true" />
            </div>
            <div>
              <h2 className={styles.panelTitle}>Aktivitas Deteksi Terkini</h2>
              <p className={styles.panelSub}>Menampilkan 5 frame deteksi terakhir yang masuk</p>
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
                        <code style={{ color: "var(--brand-primary)" }}>{rec.frame_id}</code>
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
                        {rec.latency_ms > 0 ? `${rec.latency_ms.toFixed(1)} ms` : "—"}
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
