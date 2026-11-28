/**
 * StreamSourcePage.tsx – Halaman Kendali Sumber Video Stream, Overlay & Webcam Simulator
 */

import { DetectionPanel } from "../components/DetectionPanel";
import { UAVSimulator } from "../components/UAVSimulator";
import { VideoStream } from "../components/VideoStream";
import {
  CameraIcon,
  LayersIcon,
  RefreshCwIcon,
  WifiIcon,
  WifiOffIcon,
} from "../components/icons";
import type { UAVSimulatorState } from "../hooks/useUAVSimulator";
import type { ConnectionStatus, Detection, Stats } from "../hooks/useUAVStream";
import styles from "./StreamSourcePage.module.css";

interface Props {
  status: ConnectionStatus;
  stats: Stats;
  frameDataUrl: string | null;
  detections: Detection[];
  showOverlay: boolean;
  onToggleOverlay: (val: boolean) => void;
  onReconnect: () => void;
  simulator: UAVSimulatorState;
}

export function StreamSourcePage({
  status,
  stats,
  frameDataUrl,
  detections,
  showOverlay,
  onToggleOverlay,
  onReconnect,
  simulator,
}: Props) {
  const isConnected = status === "connected";

  return (
    <div className={styles.page}>
      {/* Bar Kontrol Sumber Stream & Overlay */}
      <div className={styles.controlCard} role="region" aria-label="Kontrol Sumber Stream Video">
        <div className={styles.sourceBadges}>
          <span
            className={`${styles.sourcePill} ${
              isConnected ? styles.sourceActive : styles.sourceError
            }`}
          >
            {isConnected ? (
              <WifiIcon size={14} aria-hidden="true" />
            ) : (
              <WifiOffIcon size={14} aria-hidden="true" />
            )}
            <span>
              {isConnected
                ? "Viewer WS Terhubung"
                : status === "connecting"
                  ? "Menghubungkan WS..."
                  : "WS Terputus"}
            </span>
          </span>

          <span className={`${styles.sourcePill} ${simulator.active ? styles.sourceActive : ""}`}>
            <CameraIcon size={14} aria-hidden="true" />
            <span>
              Webcam Simulator: {simulator.active ? `Aktif (${simulator.fps} FPS)` : "Siaga"}
            </span>
          </span>

          <code className={styles.endpointCode} title="Endpoint WebSocket pengirim frame UAV">
            Ingress: /ws/stream
          </code>
          <code className={styles.endpointCode} title="Endpoint WebSocket penerima hasil deteksi">
            Stream: {stats.fps > 0 ? `${stats.fps.toFixed(1)} FPS` : "0.0 FPS"}
          </code>
        </div>

        <div className={styles.controlActions}>
          <label
            className={styles.toggleSwitch}
            title="Tampilkan atau sembunyikan bounding box deteksi pada video"
          >
            <input
              type="checkbox"
              checked={showOverlay}
              onChange={(e) => onToggleOverlay(e.target.checked)}
            />
            <span className={styles.switchTrack} aria-hidden="true">
              <span className={styles.switchKnob} />
            </span>
            <span className={styles.toggleLabel}>
              <LayersIcon size={15} aria-hidden="true" />
              <span>Overlay Deteksi</span>
            </span>
          </label>

          {!isConnected && (
            <button type="button" className={styles.reconnectBtn} onClick={onReconnect}>
              <RefreshCwIcon size={14} aria-hidden="true" />
              <span>Hubungkan Ulang</span>
            </button>
          )}
        </div>
      </div>

      {/* Workspace Utama: Video Stream Viewport + Panel Simulator & Deteksi */}
      <div className={styles.workspace}>
        <div className={styles.videoColumn}>
          <VideoStream
            frameDataUrl={frameDataUrl}
            detections={detections}
            showOverlay={showOverlay}
          />
        </div>

        <aside className={styles.sideColumn} aria-label="Panel Kontrol Simulator dan Deteksi">
          <UAVSimulator simulator={simulator} />
          <DetectionPanel detections={detections} />
        </aside>
      </div>
    </div>
  );
}
