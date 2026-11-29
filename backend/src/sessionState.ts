/**
 * sessionState.ts – State In-Memory untuk Sesi Monitoring Aktif
 * Memisahkan counter real-time agar dapat di-reset saat sesi baru dimulai,
 * diakhiri, atau dihapus dari database.
 */

export const CBAM_CLASSES = [
  "Ripe",
  "Underripe",
  "Unripe",
  "Abnormal",
  "Flower",
] as const;

export type CBAMClass = (typeof CBAM_CLASSES)[number];

export interface DetectionItem {
  label: string;
  confidence: number;
  x: number;
  y: number;
  w: number;
  h: number;
  track_id?: string | null;
  is_duplicate?: boolean | number;
}

function createEmptyClassCounts(): Record<CBAMClass, number> {
  return {
    Ripe: 0,
    Underripe: 0,
    Unripe: 0,
    Abnormal: 0,
    Flower: 0,
  };
}

export const sessionState = {
  frames: 0,
  detections: 0,
  uniqueDetections: 0,
  classCounts: createEmptyClassCounts(),
  uniqueClassCounts: createEmptyClassCounts(),
};

export function resetInMemorySessionState() {
  sessionState.frames = 0;
  sessionState.detections = 0;
  sessionState.uniqueDetections = 0;
  sessionState.classCounts = createEmptyClassCounts();
  sessionState.uniqueClassCounts = createEmptyClassCounts();
}

export function incrementSessionFrames() {
  sessionState.frames += 1;
}

export function addInMemoryDetections(detections: DetectionItem[]) {
  sessionState.detections += detections.length;
  for (const det of detections) {
    if (det.label in sessionState.classCounts) {
      sessionState.classCounts[det.label as CBAMClass] += 1;
    }
    const isDup = Boolean(det.is_duplicate);
    if (!isDup) {
      sessionState.uniqueDetections += 1;
      if (det.label in sessionState.uniqueClassCounts) {
        sessionState.uniqueClassCounts[det.label as CBAMClass] += 1;
      }
    }
  }
}

export function calculateHarvestReadinessIndex(
  counts: Record<CBAMClass, number>
): number {
  const fruitTotal =
    counts.Ripe + counts.Underripe + counts.Unripe + counts.Abnormal;
  if (fruitTotal <= 0) return 0;
  const hri = (counts.Ripe / fruitTotal) * 100;
  return Number(hri.toFixed(2));
}
