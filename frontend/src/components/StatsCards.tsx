/**
 * StatsCards – 4-Column Unified Telemetry Readout Strip
 */

import type { CSSProperties } from "react";
import type { Stats } from "../hooks/useUAVStream";
import { ClockIcon, FilmIcon, TargetIcon, ZapIcon } from "./icons";
import styles from "./StatsCards.module.css";

interface Props {
  stats: Stats;
}

export function StatsCards({ stats }: Props) {
  const cells = [
    {
      title: "Frame Diterima",
      value: stats.frameCount.toLocaleString("id-ID"),
      subtext: "Total frame aliran optik UAV",
      Icon: FilmIcon,
      accent: "#15803D",
    },
    {
      title: "Deteksi Tandan",
      value: stats.detectionCount.toLocaleString("id-ID"),
      subtext: "Akumulasi objek sawit terdeteksi",
      Icon: TargetIcon,
      accent: "#166534",
    },
    {
      title: "Kecepatan Inferensi",
      value: stats.fps > 0 ? stats.fps.toFixed(1) : "0.0",
      unit: "FPS",
      subtext: "Throughput pemrosesan real-time",
      Icon: ZapIcon,
      accent: "#B45309",
    },
    {
      title: "Latensi YOLO",
      value: stats.latencyMs !== null ? stats.latencyMs.toFixed(1) : "—",
      unit: stats.latencyMs !== null ? "ms" : "",
      subtext: "Waktu inferensi per frame",
      Icon: ClockIcon,
      accent: "#0369A1",
    },
  ];

  return (
    <div className={styles.strip} role="region" aria-label="Telemetri Operasional Drone">
      {cells.map((c) => {
        const IconComponent = c.Icon;
        return (
          <div
            key={c.title}
            className={styles.cell}
            style={{ "--cell-accent": c.accent } as CSSProperties}
          >
            <div className={styles.cellHeader}>
              <span className={styles.cellTitle}>{c.title}</span>
              <span className={styles.iconWrap} aria-hidden="true">
                <IconComponent size={16} />
              </span>
            </div>

            <div className={styles.cellBody}>
              <span className={styles.cellValue}>{c.value}</span>
              {c.unit && <span className={styles.cellUnit}>{c.unit}</span>}
            </div>

            <span className={styles.cellSubtext}>{c.subtext}</span>
          </div>
        );
      })}
    </div>
  );
}
