/**
 * useUAVSimulator – Custom hook untuk mengontrol webcam simulator secara persisten
 * agar tetap mengirim frame meski pengguna berpindah antar halaman.
 */

import { useCallback, useEffect, useRef, useState } from "react";

function getStreamWsUrls(): string[] {
  if (import.meta.env.VITE_STREAM_WS_URL) {
    return [import.meta.env.VITE_STREAM_WS_URL];
  }
  if (typeof window === "undefined") {
    return ["ws://127.0.0.1:3000/ws/stream"];
  }
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const urls: string[] = [];

  if (window.location.host) {
    urls.push(`${protocol}//${window.location.host}/ws/stream`);
  }
  if (protocol === "ws:" && window.location.port !== "3000") {
    urls.push(`ws://${window.location.hostname}:3000/ws/stream`);
  }
  return urls.length > 0 ? urls : ["ws://127.0.0.1:3000/ws/stream"];
}

const DEFAULT_FPS = 10;
const JPEG_QUALITY = 0.7;

export interface UAVSimulatorState {
  active: boolean;
  wsStatus: "disconnected" | "connecting" | "connected";
  fps: number;
  frameCounter: number;
  errorMsg: string | null;
  stream: MediaStream | null;
  setFps: (fps: number) => void;
  startStream: () => Promise<void>;
  stopStream: () => void;
}

export function useUAVSimulator(): UAVSimulatorState {
  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isActiveRef = useRef<boolean>(false);
  const urlIndexRef = useRef<number>(0);
  const connectWsRef = useRef<() => void>(() => {});

  const [active, setActive] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [wsStatus, setWsStatus] = useState<"disconnected" | "connecting" | "connected">(
    "disconnected"
  );
  const [fps, setFps] = useState(DEFAULT_FPS);
  const [frameCounter, setFrameCounter] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const connectWs = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    const prevWs = wsRef.current;
    if (prevWs) {
      wsRef.current = null;
      try {
        prevWs.close();
      } catch {
        // ignore
      }
    }

    const urls = getStreamWsUrls();
    const targetUrl = urls[urlIndexRef.current % urls.length];

    setWsStatus("connecting");
    const ws = new WebSocket(targetUrl);
    wsRef.current = ws;
    let opened = false;

    ws.onopen = () => {
      if (wsRef.current !== ws) {
        ws.close();
        return;
      }
      opened = true;
      setWsStatus("connected");
    };

    ws.onclose = () => {
      if (wsRef.current !== ws) return;
      wsRef.current = null;
      setWsStatus("disconnected");

      if (!opened && urls.length > 1) {
        urlIndexRef.current = (urlIndexRef.current + 1) % urls.length;
      }

      if (isActiveRef.current) {
        reconnectTimerRef.current = setTimeout(() => {
          if (isActiveRef.current) {
            connectWsRef.current();
          }
        }, 2000);
      }
    };

    ws.onerror = () => {
      if (wsRef.current !== ws) return;
      setWsStatus("disconnected");
    };
  }, []);

  useEffect(() => {
    connectWsRef.current = connectWs;
  }, [connectWs]);

  const sendFrame = useCallback(() => {
    const ws = wsRef.current;
    const video = hiddenVideoRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !video || video.readyState < 2) return;

    if (!canvasRef.current) {
      canvasRef.current = document.createElement("canvas");
    }
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const reader = new FileReader();
        reader.onloadend = () => {
          const b64 = (reader.result as string).split(",")[1];
          const frameId = `sim-${Date.now()}`;
          if (wsRef.current === ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "frame", data: b64, frame_id: frameId }));
            setFrameCounter((n) => n + 1);
          }
        };
        reader.readAsDataURL(blob);
      },
      "image/jpeg",
      JPEG_QUALITY
    );
  }, []);

  const startStream = useCallback(async () => {
    setErrorMsg(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = mediaStream;
      setStream(mediaStream);

      if (!hiddenVideoRef.current) {
        const videoEl = document.createElement("video");
        videoEl.muted = true;
        videoEl.playsInline = true;
        hiddenVideoRef.current = videoEl;
      }
      hiddenVideoRef.current.srcObject = mediaStream;
      await hiddenVideoRef.current.play();

      isActiveRef.current = true;
      connectWs();
      setActive(true);
    } catch (err) {
      console.error("Gagal mengakses kamera:", err);
      setErrorMsg("Tidak bisa mengakses kamera. Pastikan izin kamera diberikan di browser.");
    }
  }, [connectWs]);

  const stopStream = useCallback(() => {
    isActiveRef.current = false;
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    const ws = wsRef.current;
    wsRef.current = null;
    ws?.close();

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (hiddenVideoRef.current) {
      hiddenVideoRef.current.srcObject = null;
    }

    setStream(null);
    setActive(false);
    setWsStatus("disconnected");
    setFrameCounter(0);
  }, []);

  useEffect(() => {
    if (!active) return;
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(sendFrame, 1000 / fps);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [active, fps, sendFrame]);

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, [stopStream]);

  return {
    active,
    wsStatus,
    fps,
    frameCounter,
    errorMsg,
    stream,
    setFps,
    startStream,
    stopStream,
  };
}
