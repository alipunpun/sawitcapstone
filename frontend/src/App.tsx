/**
 * App.tsx – Multi-Page Precision AgriTech Shell (AgroPalm Vision)
 *
 * 4 Halaman Terpisah:
 *  1. Dashboard          (#/dashboard)
 *  2. Video Stream Source (#/stream)
 *  3. Database           (#/database)
 *  4. Insight Analysis   (#/insights)
 */

import { useCallback, useEffect, useState } from "react";
import {
  ActivityIcon,
  BarChart3Icon,
  CameraIcon,
  DatabaseIcon,
  LayoutDashboardIcon,
  PalmTreeIcon,
  RefreshCwIcon,
  VideoIcon,
  WifiIcon,
  WifiOffIcon,
} from "./components/icons";
import { useSessionSummary } from "./hooks/useSessionSummary";
import { useUAVSimulator } from "./hooks/useUAVSimulator";
import { useUAVStream } from "./hooks/useUAVStream";
import { DashboardPage } from "./pages/DashboardPage";
import { DatabasePage } from "./pages/DatabasePage";
import { InsightAnalysisPage } from "./pages/InsightAnalysisPage";
import { StreamSourcePage } from "./pages/StreamSourcePage";
import type { PageId } from "./types/navigation";
import "./App.css";

interface NavConfig {
  id: PageId;
  label: string;
  shortDesc: string;
  pageTitle: string;
  pageSubtitle: string;
  Icon: typeof LayoutDashboardIcon;
}

const NAV_ITEMS: NavConfig[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    shortDesc: "Ringkasan Operasional",
    pageTitle: "Dashboard Monitoring",
    pageSubtitle: "Ringkasan metrik UAV, pratinjau live feed, dan kesiapan panen sawit",
    Icon: LayoutDashboardIcon,
  },
  {
    id: "stream",
    label: "Video Stream Source",
    shortDesc: "Kamera UAV & Simulator",
    pageTitle: "Video Stream Source",
    pageSubtitle: "Kendali sumber kamera drone, overlay deteksi, dan webcam simulator",
    Icon: VideoIcon,
  },
  {
    id: "database",
    label: "Database",
    shortDesc: "Sesi SQLite & Log Event",
    pageTitle: "Database Sesi & Riwayat",
    pageSubtitle: "Manajemen sesi monitoring SQLite persisten, log frame, dan ekspor laporan",
    Icon: DatabaseIcon,
  },
  {
    id: "insights",
    label: "Insight Analysis",
    shortDesc: "Grafik CBAM & Panen",
    pageSubtitle: "Distribusi 5 kelas CBAM, tren waktu nyata, dan rekomendasi panen otomatis",
    pageTitle: "Insight Analysis & Agronomi",
    Icon: BarChart3Icon,
  },
];

function getPageFromHash(): PageId {
  if (typeof window === "undefined") return "dashboard";
  const raw = window.location.hash.replace(/^#\/?/, "").toLowerCase();
  if (raw === "stream" || raw === "database" || raw === "insights" || raw === "dashboard") {
    return raw;
  }
  return "dashboard";
}

function App() {
  const [activePage, setActivePage] = useState<PageId>(() => getPageFromHash());
  const [showOverlay, setShowOverlay] = useState<boolean>(true);

  // State WebSocket stream, simulator webcam, dan ringkasan sesi tetap hidup antar halaman
  const {
    frameDataUrl,
    detections,
    detectionHistory,
    clearHistory,
    status,
    stats,
    connect,
  } = useUAVStream();

  const simulator = useUAVSimulator();

  const {
    summary,
    apiAvailable,
    durationSec,
    isMutatingSession,
    startNewSession,
    endActiveSession,
    deleteSession,
    downloadCsv,
    openPdfReport,
  } = useSessionSummary(stats.detectionCount, stats.frameCount);

  useEffect(() => {
    const handleHashChange = () => {
      setActivePage(getPageFromHash());
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const navigateTo = useCallback((page: PageId) => {
    setActivePage(page);
    if (window.location.hash !== `#/${page}`) {
      window.location.hash = `#/${page}`;
    }
  }, []);

  const handleStartSession = useCallback(async () => {
    if (
      summary.session_id &&
      !window.confirm(
        "Mulai sesi monitoring baru? Sesi yang sedang berjalan akan diselesaikan dan disimpan ke database."
      )
    ) {
      return;
    }
    await startNewSession("UAV-01");
  }, [startNewSession, summary.session_id]);

  const handleEndSession = useCallback(
    async (sessionId?: string) => {
      if (
        !window.confirm(
          "Akhiri sesi monitoring saat ini dan simpan ringkasan akhir ke database SQLite?"
        )
      ) {
        return;
      }
      await endActiveSession(sessionId);
    },
    [endActiveSession]
  );

  const handleDeleteSession = useCallback(
    async (sessionId: string): Promise<boolean> => {
      if (
        !window.confirm(
          `Hapus permanen sesi "${sessionId}" beserta seluruh riwayat deteksinya dari database?`
        )
      ) {
        return false;
      }
      return await deleteSession(sessionId);
    },
    [deleteSession]
  );

  const currentNav = NAV_ITEMS.find((item) => item.id === activePage) ?? NAV_ITEMS[0];
  const isConnected = status === "connected";

  return (
    <div className="shell">
      {/* Sidebar Navigasi Kiri (Desktop) */}
      <aside className="sidebarNav" aria-label="Navigasi Halaman Utama">
        <div className="sidebarTop">
          <div className="brandBlock">
            <div className="brandIconWrapper" aria-hidden="true">
              <PalmTreeIcon size={22} />
            </div>
            <div className="brandText">
              <h2 className="brandTitle">AgroPalm Vision</h2>
              <span className="brandVersion">Smart Farming v1.0</span>
            </div>
          </div>

          <span className="navSectionLabel">Menu Navigasi</span>

          <nav className="navList">
            {NAV_ITEMS.map((item) => {
              const Icon = item.Icon;
              const isActive = activePage === item.id;
              const showLiveDot =
                item.id === "stream" && (simulator.active || Boolean(frameDataUrl));

              return (
                <button
                  key={item.id}
                  type="button"
                  className={`navItem ${isActive ? "navItemActive" : ""}`}
                  onClick={() => navigateTo(item.id)}
                  aria-current={isActive ? "page" : undefined}
                >
                  <span className="navIconBox" aria-hidden="true">
                    <Icon size={17} />
                  </span>
                  <span className="navMeta">
                    <span className="navTitle">{item.label}</span>
                    <span className="navDesc">{item.shortDesc}</span>
                  </span>
                  {showLiveDot && (
                    <span
                      className="liveIndicatorDot"
                      title="Stream atau Simulator aktif"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Status Sesi Aktif di Bawah Sidebar (fokus pada Sesi & Reconnect tanpa duplikasi telemetry topHeader) */}
        <div className="sidebarFooter" role="region" aria-label="Status Sesi Monitoring">
          <span className="sidebarFooterLabel">Sesi Monitoring</span>
          <div className="sidebarSessionVal">
            {summary.session_id
              ? summary.session_id
              : apiAvailable
                ? "Belum ada sesi aktif"
                : "Backend API Offline"}
          </div>

          {!isConnected && (
            <button type="button" className="sidebarReconnectBtn" onClick={connect}>
              <RefreshCwIcon size={13} aria-hidden="true" />
              <span>Sambungkan Ulang</span>
            </button>
          )}
        </div>
      </aside>

      {/* Kontainer Konten Utama */}
      <div className="mainWrapper">
        {/* Header Kontekstual Halaman Aktif */}
        <header className="topHeader" role="banner">
          <div className="topTitleGroup">
            <span className="topBreadcrumb">AgroPalm Vision · {currentNav.label}</span>
            <h1 className="topTitle">{currentNav.pageTitle}</h1>
            <p className="topSubtitle">{currentNav.pageSubtitle}</p>
          </div>

          <div className="topTelemetry" role="status" aria-live="polite">
            {simulator.active && (
              <button
                type="button"
                className="telePill simActivePill"
                onClick={() => navigateTo("stream")}
                title="Klik untuk membuka kontrol Webcam Simulator"
              >
                <CameraIcon size={13} aria-hidden="true" />
                <span>Simulator: {simulator.fps} FPS</span>
              </button>
            )}

            <span className="telePill" title="Throughput inferensi real-time">
              <ActivityIcon size={13} style={{ color: "#15803d" }} aria-hidden="true" />
              <strong>{stats.fps > 0 ? stats.fps.toFixed(1) : "0.0"}</strong> FPS
            </span>

            {stats.latencyMs !== null && (
              <span className="telePill" title="Latensi inferensi YOLO">
                <strong>{stats.latencyMs.toFixed(1)}</strong> ms
              </span>
            )}

            <span
              className={`telePill ${isConnected ? "wsConnectedPill" : "wsDisconnectedPill"}`}
            >
              {isConnected ? (
                <WifiIcon size={13} aria-hidden="true" />
              ) : (
                <WifiOffIcon size={13} aria-hidden="true" />
              )}
              <span>{isConnected ? "Live" : "Offline"}</span>
            </span>
          </div>
        </header>

        {/* Navigasi Tab Horizontal Khusus Mobile & Tablet */}
        <nav className="mobileNav" aria-label="Navigasi Mobile">
          {NAV_ITEMS.map((item) => {
            const Icon = item.Icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`mobileNavBtn ${isActive ? "mobileNavBtnActive" : ""}`}
                onClick={() => navigateTo(item.id)}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Halaman Aktif */}
        <main className="pageBody" role="main">
          {activePage === "dashboard" && (
            <DashboardPage
              stats={stats}
              frameDataUrl={frameDataUrl}
              detections={detections}
              detectionHistory={detectionHistory}
              showOverlay={showOverlay}
              onToggleOverlay={setShowOverlay}
              summary={summary}
              durationSec={durationSec}
              apiAvailable={apiAvailable}
              isMutatingSession={isMutatingSession}
              onStartSession={handleStartSession}
              onEndSession={() => handleEndSession()}
              onNavigate={navigateTo}
            />
          )}

          {activePage === "stream" && (
            <StreamSourcePage
              status={status}
              stats={stats}
              frameDataUrl={frameDataUrl}
              detections={detections}
              showOverlay={showOverlay}
              onToggleOverlay={setShowOverlay}
              onReconnect={connect}
              simulator={simulator}
            />
          )}

          {activePage === "database" && (
            <DatabasePage
              detectionHistory={detectionHistory}
              onClearHistory={clearHistory}
              isMutatingSession={isMutatingSession}
              onStartSession={handleStartSession}
              onEndSession={handleEndSession}
              onDeleteSession={handleDeleteSession}
              onDownloadCsv={downloadCsv}
              onOpenPdf={openPdfReport}
            />
          )}

          {activePage === "insights" && (
            <InsightAnalysisPage
              summary={summary}
              durationSec={durationSec}
              apiAvailable={apiAvailable}
              history={detectionHistory}
              onDownloadCsv={() => downloadCsv()}
              onOpenPdf={() => openPdfReport()}
            />
          )}
        </main>

        {/* Footer Sistem */}
        <footer className="footer" role="contentinfo">
          <div className="footerLeft">
            <span>Capstone Project · Sistem Deteksi Buah Sawit Berbasis Drone</span>
            <span className="footerDot" aria-hidden="true" />
            <span>YOLO11s-CBAM-WIoU Computer Vision Pipeline</span>
          </div>
          <div>
            <span>
              Backend API &amp; WebSocket Port: <strong>3000</strong>
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default App;
