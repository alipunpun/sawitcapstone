/**
 * DatabasePage.tsx – Halaman Manajemen Sesi SQLite Persisten & Log Deteksi Real-Time
 */

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { DetectionHistory } from "../components/DetectionHistory";
import {
  DatabaseIcon,
  DownloadIcon,
  EyeIcon,
  PlayIcon,
  PrinterIcon,
  RefreshCwIcon,
  SearchIcon,
  SquareIcon,
  Trash2Icon,
} from "../components/icons";
import type { DetectionRecord } from "../hooks/useUAVStream";
import { CBAM_CLASSES, getLabelInfo } from "../utils/labels";
import styles from "./DatabasePage.module.css";

interface DbSessionSummary {
  session_id: string;
  total_tbs: number;
  unique_tbs: number;
  ripe_count: number;
  underripe_count: number;
  unripe_count: number;
  abnormal_count: number;
  flower_count: number;
  harvest_readiness_pct: number;
}

interface DbSession {
  id: string;
  uav_id: string;
  lat: number | null;
  lon: number | null;
  started_at: string;
  ended_at: string | null;
  status: "active" | "completed" | "aborted";
  total_events: number;
  summary: DbSessionSummary | null;
}

interface SessionDetailResponse {
  success: boolean;
  session: DbSession;
  summary: DbSessionSummary;
  detections_count: number;
  unique_detections_count: number;
}

interface Props {
  detectionHistory: DetectionRecord[];
  onClearHistory: () => void;
  isMutatingSession: boolean;
  onStartSession: () => Promise<void>;
  onEndSession: (sessionId?: string) => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<boolean>;
  onDownloadCsv: (sessionId?: string) => void;
  onOpenPdf: (sessionId?: string) => void;
}

export function DatabasePage({
  detectionHistory,
  onClearHistory,
  isMutatingSession,
  onStartSession,
  onEndSession,
  onDeleteSession,
  onDownloadCsv,
  onOpenPdf,
}: Props) {
  const [sessions, setSessions] = useState<DbSession[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<SessionDetailResponse | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [selectedClass, setSelectedClass] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/sessions", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { success: boolean; sessions: DbSession[] };
      setSessions(data.sessions ?? []);
      setApiError(null);
    } catch {
      setApiError(
        "Tidak dapat memuat daftar sesi dari SQLite backend (/api/sessions). Pastikan backend berjalan."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchSessions();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchSessions]);

  const handleSelectSession = async (sessionId: string) => {
    if (selectedDetail?.session.id === sessionId) {
      setSelectedDetail(null);
      return;
    }
    setLoadingDetailId(sessionId);
    try {
      const res = await fetch(`/api/session/${sessionId}/summary`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as SessionDetailResponse;
      if (data.success) {
        setSelectedDetail(data);
      }
    } catch {
      // ignore
    } finally {
      setLoadingDetailId(null);
    }
  };

  const handleStart = async () => {
    await onStartSession();
    await fetchSessions();
  };

  const handleEnd = async () => {
    const activeSess = sessions.find((s) => s.status === "active");
    await onEndSession(activeSess?.id);
    await fetchSessions();
  };

  const handleDelete = async (sessionId: string) => {
    setDeletingId(sessionId);
    try {
      const ok = await onDeleteSession(sessionId);
      if (ok) {
        if (selectedDetail?.session.id === sessionId) {
          setSelectedDetail(null);
        }
        await fetchSessions();
      }
    } finally {
      setDeletingId(null);
    }
  };

  const filteredHistory = useMemo(() => {
    return detectionHistory.filter((rec) => {
      const matchesQuery =
        searchQuery.trim() === "" ||
        rec.frame_id.toLowerCase().includes(searchQuery.trim().toLowerCase());
      const matchesClass =
        selectedClass === "ALL" ||
        rec.detections.some((d) => d.label === selectedClass);
      return matchesQuery && matchesClass;
    });
  }, [detectionHistory, searchQuery, selectedClass]);

  const activeSession = sessions.find((s) => s.status === "active");

  return (
    <div className={styles.page}>
      {/* Bagian 1: Tabel Database Sesi Monitoring (SQLite) */}
      <section className={styles.card} aria-label="Database Sesi Monitoring SQLite">
        <div className={styles.header}>
          <div className={styles.titleGroup}>
            <div className={styles.iconBox}>
              <DatabaseIcon size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 className={styles.title}>Database Sesi Monitoring (SQLite)</h2>
              <p className={styles.subtitle}>
                Rekapitulasi persisten sesi penerbangan UAV, deduplikasi TBS, dan ekspor laporan resmi
              </p>
            </div>
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={fetchSessions}
              disabled={loading}
              title="Muat ulang daftar sesi dari SQLite"
            >
              <RefreshCwIcon size={14} aria-hidden="true" />
              <span>{loading ? "Memuat..." : "Refresh"}</span>
            </button>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={handleStart}
              disabled={isMutatingSession}
            >
              <PlayIcon size={13} aria-hidden="true" />
              <span>Sesi Baru</span>
            </button>
            {activeSession && (
              <button
                type="button"
                className={styles.btnWarn}
                onClick={handleEnd}
                disabled={isMutatingSession}
              >
                <SquareIcon size={13} aria-hidden="true" />
                <span>Akhiri Sesi Aktif</span>
              </button>
            )}
          </div>
        </div>

        {apiError && <div className={styles.errorBanner}>{apiError}</div>}

        {!loading && sessions.length === 0 && !apiError ? (
          <div className={styles.emptyState}>
            Belum ada sesi tersimpan di database SQLite. Klik <strong>Sesi Baru</strong> atau
            alirkan video di halaman <strong>Video Stream Source</strong> untuk memulai sesi.
          </div>
        ) : (
          sessions.length > 0 && (
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>ID Sesi</th>
                    <th>Unit UAV</th>
                    <th>Waktu Mulai</th>
                    <th>Status</th>
                    <th>Event Mentah</th>
                    <th>TBS Unik</th>
                    <th>HRI (%)</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((sess) => {
                    const isSelected = selectedDetail?.session.id === sess.id;
                    const hriPct = sess.summary?.harvest_readiness_pct ?? 0;
                    const uniqueTbs = sess.summary?.unique_tbs ?? sess.total_events;

                    return (
                      <tr
                        key={sess.id}
                        className={isSelected ? styles.selectedRow : undefined}
                      >
                        <td>
                          <span className={styles.idText}>{sess.id}</span>
                        </td>
                        <td className={styles.monoCell}>{sess.uav_id}</td>
                        <td className={styles.monoCell}>
                          {new Date(sess.started_at).toLocaleString("id-ID", {
                            dateStyle: "short",
                            timeStyle: "medium",
                          })}
                        </td>
                        <td>
                          <span
                            className={`${styles.statusPill} ${
                              sess.status === "active"
                                ? styles.statusActive
                                : styles.statusCompleted
                            }`}
                          >
                            {sess.status === "active" ? "● Aktif" : "Selesai"}
                          </span>
                        </td>
                        <td className={styles.monoCell}>
                          {sess.total_events.toLocaleString("id-ID")}
                        </td>
                        <td className={styles.monoCell}>
                          {uniqueTbs.toLocaleString("id-ID")}
                        </td>
                        <td
                          className={styles.monoCell}
                          style={{ color: "var(--brand-primary)" }}
                        >
                          {hriPct.toFixed(1)}%
                        </td>
                        <td>
                          <div className={styles.rowActionGroup} role="group" aria-label={`Aksi sesi ${sess.id}`}>
                            <button
                              type="button"
                              className={`${styles.segBtn} ${isSelected ? styles.segBtnActive : ""}`}
                              onClick={() => handleSelectSession(sess.id)}
                              title="Lihat rincian 5 kelas CBAM sesi ini"
                            >
                              <EyeIcon size={13} aria-hidden="true" />
                              <span>
                                {loadingDetailId === sess.id
                                  ? "..."
                                  : isSelected
                                    ? "Tutup"
                                    : "Detail"}
                              </span>
                            </button>
                            <button
                              type="button"
                              className={styles.segBtn}
                              onClick={() => onDownloadCsv(sess.id)}
                              title="Unduh CSV deteksi sesi ini"
                            >
                              <DownloadIcon size={13} aria-hidden="true" />
                              <span>CSV</span>
                            </button>
                            <button
                              type="button"
                              className={styles.segBtn}
                              onClick={() => onOpenPdf(sess.id)}
                              title="Buka laporan HTML/PDF sesi ini"
                            >
                              <PrinterIcon size={13} aria-hidden="true" />
                              <span>PDF</span>
                            </button>
                            <button
                              type="button"
                              className={`${styles.segBtn} ${styles.segBtnDanger}`}
                              onClick={() => handleDelete(sess.id)}
                              disabled={isMutatingSession || deletingId === sess.id}
                              aria-label={`Hapus sesi ${sess.id}`}
                              title="Hapus sesi ini beserta data deteksinya dari database"
                            >
                              <Trash2Icon size={13} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* Panel Detail Sesi Terpilih */}
        {selectedDetail && (
          <div className={styles.detailBox} role="region" aria-label="Detail Sesi Terpilih">
            <div className={styles.detailHeader}>
              <div>
                <h3 className={styles.detailTitle}>
                  Rincian Sesi: <code>{selectedDetail.session.id}</code>
                </h3>
                <p style={{ margin: "2px 0 0", fontSize: "0.76rem", color: "var(--text-secondary)" }}>
                  Total Event: <strong>{selectedDetail.detections_count}</strong> · TBS Unik
                  (Deduplikasi): <strong>{selectedDetail.unique_detections_count}</strong> · HRI:{" "}
                  <strong>{selectedDetail.summary.harvest_readiness_pct.toFixed(1)}%</strong>
                </p>
              </div>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => onDownloadCsv(selectedDetail.session.id)}
                >
                  <DownloadIcon size={14} aria-hidden="true" />
                  <span>Unduh CSV Lengkap</span>
                </button>
                <button
                  type="button"
                  className={styles.btnSecondary}
                  onClick={() => onOpenPdf(selectedDetail.session.id)}
                >
                  <PrinterIcon size={14} aria-hidden="true" />
                  <span>Cetak Laporan PDF</span>
                </button>
                <button
                  type="button"
                  className={styles.btnDanger}
                  onClick={() => handleDelete(selectedDetail.session.id)}
                  disabled={isMutatingSession || deletingId === selectedDetail.session.id}
                >
                  <Trash2Icon size={14} aria-hidden="true" />
                  <span>
                    {deletingId === selectedDetail.session.id ? "Menghapus..." : "Hapus Sesi"}
                  </span>
                </button>
              </div>
            </div>

            <div className={styles.detailGrid}>
              {(
                [
                  { cls: "Ripe", count: selectedDetail.summary.ripe_count },
                  { cls: "Underripe", count: selectedDetail.summary.underripe_count },
                  { cls: "Unripe", count: selectedDetail.summary.unripe_count },
                  { cls: "Abnormal", count: selectedDetail.summary.abnormal_count },
                  { cls: "Flower", count: selectedDetail.summary.flower_count },
                ] as const
              ).map(({ cls, count }) => {
                const info = getLabelInfo(cls);
                return (
                  <div
                    key={cls}
                    className={styles.detailStat}
                    style={{ "--cls-color": info.color } as CSSProperties}
                  >
                    <span className={styles.detailStatLabel}>
                      {info.key} ({info.shortLabelId})
                    </span>
                    <span className={styles.detailStatVal}>
                      {count.toLocaleString("id-ID")}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Bagian 2: Log Deteksi Frame Real-Time dengan Filter Terintegrasi */}
      <DetectionHistory
        history={filteredHistory}
        onClear={onClearHistory}
        toolbarSlot={
          <div className={styles.inlineFilterBar} role="search" aria-label="Filter Log Deteksi Real-Time">
            <div className={styles.filterPills}>
              <button
                type="button"
                className={`${styles.filterPill} ${
                  selectedClass === "ALL" ? styles.filterPillActive : ""
                }`}
                onClick={() => setSelectedClass("ALL")}
              >
                Semua ({detectionHistory.length})
              </button>
              {CBAM_CLASSES.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  className={`${styles.filterPill} ${
                    selectedClass === cls ? styles.filterPillActive : ""
                  }`}
                  onClick={() => setSelectedClass(cls)}
                >
                  {cls}
                </button>
              ))}
            </div>

            <div className={styles.searchInputWrap}>
              <SearchIcon size={14} style={{ color: "var(--text-muted)" }} aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari Frame ID..."
                className={styles.searchInput}
                aria-label="Cari berdasarkan Frame ID"
              />
            </div>
          </div>
        }
      />
    </div>
  );
}
