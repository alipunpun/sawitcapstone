/**
 * useUAVStream – custom hook
 *
 * Menghubungkan ke WebSocket /ws/detection dan mengelola:
 *  - frame (base64 JPEG terakhir)
 *  - deteksi (bounding box terbaru)
 *  - riwayat deteksi (50 frame terakhir)
 *  - status koneksi, heartbeat ping & auto-reconnect aman terhadap HMR/StrictMode
 *  - statistik performa (FPS, latency, frame count)
 */

import { useCallback, useEffect, useRef, useState } from "react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export interface Detection {
  label: string;
  confidence: number;
  x: number;
  y: number;
  w: number;
  h: number;
  track_id?: string;
  is_duplicate?: boolean;
}

export interface DetectionRecord {
  frame_id: string;
  detections: Detection[];
  latency_ms: number;
  fps: number;
  timestamp: number;
  received_at: number; // Date.now() saat diterima browser
}

export type ConnectionStatus = "connecting" | "connected" | "disconnected" | "error";

export interface Stats {
  frameCount: number;
  detectionCount: number;
  latencyMs: number | null;
  fps: number;
}

interface UseUAVStreamReturn {
  frameDataUrl: string | null;
  detections: Detection[];
  detectionHistory: DetectionRecord[];
  clearHistory: () => void;
  status: ConnectionStatus;
  stats: Stats;
  connect: () => void;
  disconnect: () => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function getWebSocketUrls(): string[] {
  if (import.meta.env.VITE_WS_URL) {
    return [import.meta.env.VITE_WS_URL];
  }
  if (typeof window === "undefined") {
    return ["ws://127.0.0.1:3000/ws/detection"];
  }
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const urls: string[] = [];

  if (window.location.host) {
    urls.push(`${protocol}//${window.location.host}/ws/detection`);
  }

  // Fallback langsung ke port backend 3000 (HTTP/WS) jika proxy dev/preview gagal
  if (protocol === "ws:" && window.location.port !== "3000") {
    urls.push(`ws://${window.location.hostname}:3000/ws/detection`);
  }

  return urls.length > 0 ? urls : ["ws://127.0.0.1:3000/ws/detection"];
}

const MAX_HISTORY = 50;
const HEARTBEAT_INTERVAL_MS = 25000;
const RECONNECT_DELAY_MS = 2500;

export function useUAVStream(): UseUAVStreamReturn {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartbeatIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const urlIndexRef = useRef<number>(0);
  const connectRef = useRef<() => void>(() => {});

  const [frameDataUrl, setFrameDataUrl] = useState<string | null>(null);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [detectionHistory, setDetectionHistory] = useState<DetectionRecord[]>([]);
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [stats, setStats] = useState<Stats>({
    frameCount: 0,
    detectionCount: 0,
    latencyMs: null,
    fps: 0,
  });

  // FPS tracking (client-side frame rendering fallback)
  const frameTimestamps = useRef<number[]>([]);

  const calculateFps = useCallback(() => {
    const now = Date.now();
    frameTimestamps.current = frameTimestamps.current.filter((t) => now - t < 1000);
    return frameTimestamps.current.length;
  }, []);

  const clearTimers = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
      heartbeatIntervalRef.current = null;
    }
  }, []);

  const scheduleReconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    if (!isMountedRef.current) return;

    reconnectTimeoutRef.current = setTimeout(() => {
      if (
        isMountedRef.current &&
        (!wsRef.current ||
          wsRef.current.readyState === WebSocket.CLOSED ||
          wsRef.current.readyState === WebSocket.CLOSING)
      ) {
        connectRef.current();
      }
    }, RECONNECT_DELAY_MS);
  }, []);

  const connect = useCallback(() => {
    if (!isMountedRef.current) return;

    const existing = wsRef.current;
    if (existing) {
      if (existing.readyState === WebSocket.OPEN) {
        setStatus("connected");
        return;
      }
      if (existing.readyState === WebSocket.CONNECTING) {
        setStatus("connecting");
        return;
      }
      // Bersihkan socket lama sebelum membuat koneksi baru
      wsRef.current = null;
      try {
        existing.close();
      } catch {
        // ignore
      }
    }

    clearTimers();
    setStatus("connecting");

    const urls = getWebSocketUrls();
    const targetUrl = urls[urlIndexRef.current % urls.length];

    try {
      const ws = new WebSocket(targetUrl);
      wsRef.current = ws;
      let opened = false;

      ws.onopen = () => {
        if (!isMountedRef.current || wsRef.current !== ws) {
          ws.close();
          return;
        }
        opened = true;
        setStatus("connected");

        // Heartbeat ping berkala untuk mencegah idle timeout proxy/server
        if (heartbeatIntervalRef.current) {
          clearInterval(heartbeatIntervalRef.current);
        }
        heartbeatIntervalRef.current = setInterval(() => {
          if (wsRef.current === ws && ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify({ type: "ping", timestamp: Date.now() }));
            } catch {
              // ignore send error; onclose will handle reconnect
            }
          }
        }, HEARTBEAT_INTERVAL_MS);
      };

      ws.onmessage = (event: MessageEvent<string>) => {
        if (!isMountedRef.current || wsRef.current !== ws) return;
        try {
          const msg = JSON.parse(event.data) as Record<string, unknown>;

          if (msg.type === "frame" && typeof msg.data === "string") {
            frameTimestamps.current.push(Date.now());
            setFrameDataUrl(`data:image/jpeg;base64,${msg.data}`);
            setStats((prev) => ({
              ...prev,
              frameCount:
                typeof msg.frame_number === "number" ? msg.frame_number : prev.frameCount + 1,
              fps: calculateFps(),
            }));
          }

          if (msg.type === "detection_result") {
            const dets = (msg.detections as Detection[]) ?? [];
            const latency = typeof msg.latency_ms === "number" ? msg.latency_ms : 0;
            const currentFps = typeof msg.fps === "number" && msg.fps > 0 ? msg.fps : 0;
            const frameId =
              typeof msg.frame_id === "string" ? msg.frame_id : `f-${Date.now()}`;
            const timestamp =
              typeof msg.timestamp === "number" ? msg.timestamp : Date.now() / 1000;

            setDetections(dets);
            setStats((prev) => ({
              ...prev,
              detectionCount: prev.detectionCount + dets.length,
              latencyMs: typeof msg.latency_ms === "number" ? msg.latency_ms : prev.latencyMs,
              fps: currentFps > 0 ? currentFps : prev.fps,
            }));

            const record: DetectionRecord = {
              frame_id: frameId,
              detections: dets,
              latency_ms: latency,
              fps: currentFps,
              timestamp: timestamp,
              received_at: Date.now(),
            };

            setDetectionHistory((prev) => [record, ...prev].slice(0, MAX_HISTORY));
          }

          if (msg.type === "stream_stopped") {
            setDetections([]);
          }
        } catch {
          // ignore malformed
        }
      };

      ws.onerror = () => {
        if (!isMountedRef.current || wsRef.current !== ws) return;
        setStatus("error");
      };

      ws.onclose = () => {
        // Abaikan event close dari socket usang (HMR / StrictMode unmount)
        if (!isMountedRef.current || wsRef.current !== ws) return;

        wsRef.current = null;
        if (heartbeatIntervalRef.current) {
          clearInterval(heartbeatIntervalRef.current);
          heartbeatIntervalRef.current = null;
        }

        // Jika koneksi gagal sebelum sempat terbuka, coba endpoint alternatif (misal langsung ke :3000)
        if (!opened && urls.length > 1) {
          urlIndexRef.current = (urlIndexRef.current + 1) % urls.length;
        }

        setStatus("disconnected");
        scheduleReconnect();
      };
    } catch {
      wsRef.current = null;
      if (urls.length > 1) {
        urlIndexRef.current = (urlIndexRef.current + 1) % urls.length;
      }
      setStatus("error");
      scheduleReconnect();
    }
  }, [calculateFps, clearTimers, scheduleReconnect]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  const disconnect = useCallback(() => {
    clearTimers();
    const ws = wsRef.current;
    wsRef.current = null;
    if (ws) {
      ws.close();
    }
    setStatus("disconnected");
  }, [clearTimers]);

  const clearHistory = useCallback(() => {
    setDetectionHistory([]);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    // Tunda 0ms agar aman terhadap React StrictMode double-mount & Vite HMR
    const initTimer = window.setTimeout(() => {
      connect();
    }, 0);

    return () => {
      window.clearTimeout(initTimer);
      isMountedRef.current = false;
      clearTimers();
      const ws = wsRef.current;
      wsRef.current = null;
      if (ws) {
        ws.close();
      }
    };
  }, [connect, clearTimers]);

  return {
    frameDataUrl,
    detections,
    detectionHistory,
    clearHistory,
    status,
    stats,
    connect,
    disconnect,
  };
}
