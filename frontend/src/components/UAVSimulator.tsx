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

function UAVSimulatorView({ sim }: { sim: UAVSimulatorState }) {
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
          <CameraIcon size={16} style={{ color: "#15803d" }} aria-hidden="true" />
          <h4 className={styles.heading}>Webcam Stream Simulator</h4>
        </div>
        <span
          className={sim.active ? styles.statusConnected : styles.statusDisconnected}
          style={{ fontSize: "0.75rem" }}
        >
          {sim.active ? "● Aktif" : "○ Siaga"}
        </span>
      </div>

      <div className={styles.videoWrapper}>
        {sim.active ? (
          <video ref={previewVideoRef} className={styles.video} muted playsInline autoPlay />
        ) : (
          <div className={styles.inactiveVideo}>
            <CameraIcon size={24} />
            <span>Kamera Simulator Nonaktif</span>
          </div>
        )}
      </div>

      {sim.errorMsg && (
        <p style={{ margin: 0, fontSize: "0.78rem", color: "#dc2626", fontWeight: 600 }}>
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
      </div>
    </div>
  );
}

function StandaloneUAVSimulator() {
  const localSimulator = useUAVSimulator();
  return <UAVSimulatorView sim={localSimulator} />;
}

export function UAVSimulator({ simulator }: Props) {
  if (simulator) {
    return <UAVSimulatorView sim={simulator} />;
  }
  return <StandaloneUAVSimulator />;
}
