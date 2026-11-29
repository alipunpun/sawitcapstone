/**
 * useSessionSummary – Custom hook untuk sinkronisasi ringkasan sesi & HRI dari backend REST API
 */

import { useCallback, useEffect, useState } from "react";
import { CBAM_CLASSES, getLabelInfo } from "../utils/labels";

export interface SessionSummary {
  active?: boolean;
  session_id?: string;
  session_start: string;
  total_frames: number;
  total_detections: number;
  unique_detections?: number;
  class_counts: Record<string, number>;
  unique_class_counts?: Record<string, number>;
  harvest_readiness_index: number;
}

export const EMPTY_SUMMARY: SessionSummary = {
  active: false,
  session_id: "",
  session_start: "",
  total_frames: 0,
  total_detections: 0,
  unique_detections: 0,
  class_counts: {
    Ripe: 0,
    Underripe: 0,
    Unripe: 0,
    Abnormal: 0,
    Flower: 0,
  },
  unique_class_counts: {
    Ripe: 0,
    Underripe: 0,
    Unripe: 0,
    Abnormal: 0,
    Flower: 0,
  },
  harvest_readiness_index: 0,
};

export function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${hrs.toString().padStart(2, "0")}:${mins
    .toString()
    .padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export function getReadinessStatus(hri: number, fruitTotal: number) {
  if (fruitTotal === 0) {
    return {
      label: "Menunggu Deteksi",
      tone: "neutral" as const,
      hint: "Menunggu deteksi tandan buah sawit dari stream UAV untuk menghitung indeks panen.",
      barColor: "#94a3b8",
    };
  }
  if (hri >= 60) {
    return {
      label: "Siap Panen",
      tone: "ready" as const,
      hint: "Proporsi tandan matang ≥ 60% dari total tandan buah — direkomendasikan segera panen.",
      barColor: "#16a34a",
    };
  }
  if (hri >= 30) {
    return {
      label: "Persiapan Panen",
      tone: "preparing" as const,
      hint: "Proporsi tandan matang 30%–59% — jadwalkan persiapan tim dan logistik panen.",
      barColor: "#d97706",
    };
  }
  return {
    label: "Belum Siap Panen",
    tone: "notReady" as const,
    hint: "Dominasi tandan mengkal/mentah (< 30% matang) — pertahankan rotasi pemantauan.",
    barColor: "#dc2626",
  };
}

export function useSessionSummary(liveDetectionCount?: number, liveFrameCount?: number) {
  const [summary, setSummary] = useState<SessionSummary>(EMPTY_SUMMARY);
  const [apiAvailable, setApiAvailable] = useState<boolean>(true);
  const [durationSec, setDurationSec] = useState<number>(0);
  const [isMutatingSession, setIsMutatingSession] = useState<boolean>(false);

  const fetchSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/session/summary", { cache: "no-store" });
      if (!res.ok) {
        setApiAvailable(false);
        return;
      }
      const data = (await res.json()) as SessionSummary;
      const nextSessionId = data.session_id ?? "";
      const nextSessionStart = data.session_start ?? "";

      setSummary({
        active: Boolean(data.active ?? nextSessionId),
        session_id: nextSessionId,
        session_start: nextSessionStart,
        total_frames: Number(data.total_frames ?? 0),
        total_detections: Number(data.total_detections ?? 0),
        unique_detections: Number(data.unique_detections ?? data.total_detections ?? 0),
        class_counts: data.class_counts ?? EMPTY_SUMMARY.class_counts,
        unique_class_counts:
          data.unique_class_counts ?? data.class_counts ?? EMPTY_SUMMARY.unique_class_counts,
        harvest_readiness_index: Number.isFinite(data.harvest_readiness_index)
          ? data.harvest_readiness_index
          : 0,
      });
      if (!nextSessionStart) {
        setDurationSec(0);
      }
      setApiAvailable(true);
    } catch {
      setApiAvailable(false);
    }
  }, []);

  useEffect(() => {
    const initialTimer = window.setTimeout(fetchSummary, 0);
    const intervalTimer = window.setInterval(fetchSummary, 2500);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalTimer);
    };
  }, [fetchSummary]);

  useEffect(() => {
    if (liveDetectionCount === undefined || liveDetectionCount <= 0) return;
    const syncTimer = window.setTimeout(fetchSummary, 0);
    return () => window.clearTimeout(syncTimer);
  }, [liveDetectionCount, fetchSummary]);

  // Sinkronkan segera ketika frame pertama masuk ke stream saat belum ada sesi aktif
  useEffect(() => {
    if (liveFrameCount === undefined || liveFrameCount <= 0 || summary.session_id) return;
    const syncTimer = window.setTimeout(fetchSummary, 100);
    return () => window.clearTimeout(syncTimer);
  }, [liveFrameCount, summary.session_id, fetchSummary]);

  useEffect(() => {
    if (!summary.session_start) return;
    const startMs = new Date(summary.session_start).getTime();
    const tick = () => {
      setDurationSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [summary.session_start]);

  const startNewSession = useCallback(
    async (uavId = "UAV-01") => {
      setIsMutatingSession(true);
      try {
        await fetch("/api/session/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uav_id: uavId }),
        });
        await fetchSummary();
      } finally {
        setIsMutatingSession(false);
      }
    },
    [fetchSummary]
  );

  const endActiveSession = useCallback(
    async (sessionId?: string) => {
      setIsMutatingSession(true);
      try {
        await fetch("/api/session/end", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session_id: sessionId || summary.session_id }),
        });
        await fetchSummary();
      } finally {
        setIsMutatingSession(false);
      }
    },
    [fetchSummary, summary.session_id]
  );

  const deleteSession = useCallback(
    async (sessionId: string): Promise<boolean> => {
      setIsMutatingSession(true);
      try {
        const res = await fetch(`/api/session/${encodeURIComponent(sessionId)}`, {
          method: "DELETE",
        });
        if (!res.ok) return false;
        await fetchSummary();
        return true;
      } catch {
        return false;
      } finally {
        setIsMutatingSession(false);
      }
    },
    [fetchSummary]
  );

  const downloadCsv = useCallback(
    (targetSessionId?: string) => {
      const id = targetSessionId || summary.session_id;
      if (id) {
        window.open(`/api/export/${id}/csv`, "_blank");
        return;
      }

      const counts = summary.class_counts;
      const fruitTotal =
        (counts.Ripe ?? 0) +
        (counts.Underripe ?? 0) +
        (counts.Unripe ?? 0) +
        (counts.Abnormal ?? 0);
      const hri = Math.max(0, Math.min(100, summary.harvest_readiness_index || 0));
      const status = getReadinessStatus(hri, fruitTotal);

      const rows = [
        ["LAPORAN REKAPITULASI PEMANTAUAN TBS KELAPA SAWIT (UAV)"],
        ["ID Sesi", summary.session_id || "-"],
        ["Waktu Laporan", new Date().toLocaleString("id-ID")],
        ["Waktu Mulai Sesi", summary.session_start || "-"],
        ["Durasi Monitoring", formatDuration(durationSec)],
        ["Total Frame UAV", summary.total_frames.toString()],
        ["Total TBS Unik (Deduplikasi)", (summary.unique_detections ?? summary.total_detections).toString()],
        ["Total Deteksi Frame", summary.total_detections.toString()],
        ["Total Buah (Non-Bunga)", fruitTotal.toString()],
        ["Harvest Readiness Index (%)", hri.toFixed(2)],
        ["Status Kesiapan", status.label],
        [],
        ["Kelas Model CBAM", "Nama Agrikultur", "Jumlah TBS", "Proporsi (%)"],
        ...CBAM_CLASSES.map((cls) => {
          const meta = getLabelInfo(cls);
          const count = counts[cls] ?? 0;
          const pct =
            summary.total_detections > 0
              ? ((count / summary.total_detections) * 100).toFixed(2)
              : "0.00";
          return [cls, meta.labelId, count.toString(), `${pct}%`];
        }),
      ];

      const csvContent =
        "data:text/csv;charset=utf-8,\uFEFF" +
        rows.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");

      const link = document.createElement("a");
      link.setAttribute("href", encodeURI(csvContent));
      link.setAttribute(
        "download",
        `laporan_panen_sawit_${new Date().toISOString().slice(0, 10)}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    },
    [durationSec, summary]
  );

  const openPdfReport = useCallback(
    (targetSessionId?: string) => {
      const id = targetSessionId || summary.session_id;
      if (id) {
        window.open(`/api/export/${id}/pdf`, "_blank");
      } else {
        window.print();
      }
    },
    [summary.session_id]
  );

  return {
    summary,
    apiAvailable,
    durationSec,
    isMutatingSession,
    fetchSummary,
    startNewSession,
    endActiveSession,
    deleteSession,
    downloadCsv,
    openPdfReport,
  };
}
