/**
 * UAVSimulator – Panel Kontrol & Preview Pengiriman Frame Webcam ke Backend
 */

import { useEffect, useRef } from "react";
import { useUAVSimulator, type UAVSimulatorState } from "../hooks/useUAVSimulator";
import { CameraIcon, PlayIcon, SquareIcon } from "./icons";
import styles from "./UAVSimulator.module.css";

interface Props {
  simulator?: UAVSimulatorState;
}

export function UAVSimulator({ simulator }: Props) {
  const localSimulator = useUAVSimulator();
  const sim = simulator ?? localSimulator;
  const previewVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const videoEl = previewVideoRef.current;
    if (!videoEl) return;

    if (sim.active && sim.stream) {
      if (videoEl.srcObject !== sim.stream) {
        videoEl.srcObject = sim.stream;
      }
      videoEl.play().catch(() => {
        // Ignore autoplay interruption when switching pages
      });
    } else {
      videoEl.srcObject = null;
    }
  }, [sim.active, sim.stream]);

  return (
    <div className={styles.container} role="region" aria-label="UAV Video Camera Simulator">
      <div className={styles.header}>
        <div className={styles.headingGroup}>
          <CameraIcon size={16} style={{ color: "var(--brand-primary)" }} aria-hidden="true" />
          <h4 className={styles.heading}>Webcam Stream Simulator</h4>
        </div>
        <span
          className={sim.active ? styles.statusConnected : styles.statusStandby}
          style={{ fontSize: "0.74rem" }}
        >
          {sim.active ? "● Aktif" : "○ Siaga"}
        </span>
      </div>

      {/* Expand live 16:9 preview only when simulator is active; stay compact in standby */}
      {sim.active ? (
        <div className={styles.videoWrapper}>
          <video ref={previewVideoRef} className={styles.video} muted playsInline autoPlay />
        </div>
      ) : (
        <div className={styles.standbyWell}>
          <CameraIcon size={16} aria-hidden="true" />
          <span>Kamera siaga — klik mulai untuk menyiarkan webcam browser</span>
        </div>
      )}

      {sim.errorMsg && (
        <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--status-danger)", fontWeight: 600 }}>
          {sim.errorMsg}
        </p>
      )}

      <div className={styles.controls}>
        {!sim.active ? (
          <button
            type="button"
            className={`${styles.btnAction} ${styles.btnStart}`}
            onClick={sim.startStream}
          >
            <PlayIcon size={14} />
            Mulai Stream Webcam
          </button>
        ) : (
          <button
            type="button"
            className={`${styles.btnAction} ${styles.btnStop}`}
            onClick={sim.stopStream}
          >
            <SquareIcon size={14} />
            Hentikan Stream
          </button>
        )}

        <div className={styles.fpsControl}>
          <div className={styles.fpsLabel}>
            <span>Tingkat Frame (FPS):</span>
            <span className={styles.fpsValue}>{sim.fps} FPS</span>
          </div>
          <input
            type="range"
            min="1"
            max="30"
            value={sim.fps}
            onChange={(e) => sim.setFps(Number(e.target.value))}
            className={styles.slider}
            aria-label="Frame rate slider"
          />
        </div>

        {sim.active && (
          <div className={styles.infoBar}>
            <div className={styles.infoItem}>
              WebSocket:{" "}
              <span
                className={
                  sim.wsStatus === "connected" ? styles.statusConnected : styles.statusDisconnected
                }
              >
                {sim.wsStatus}
              </span>
            </div>
            <div className={styles.infoItem}>
              Terkirim: <strong>{sim.frameCounter.toLocaleString("id-ID")}</strong>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
