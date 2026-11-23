# AgroPalm Vision — Sistem Deteksi & Monitoring TBS Kelapa Sawit Real-Time via UAV

Sistem pemantauan, klasifikasi tingkat kematangan, dan penghitungan **Tandan Buah Segar (TBS)** kelapa sawit secara *real-time* dari aliran video **UAV / Drone** menggunakan arsitektur *microservices* terintegrasi:

- **AI Inference Engine**: Python + FastAPI + **YOLO11s-CBAM-WIoU** (5 Kelas Kematangan) + **ObjectTracker** (Deduplikasi Multi-Frame)
- **API Bridge & Persistence**: **ElysiaJS + Bun** + WebSocket Real-Time + **SQLite** (`bun:sqlite`)
- **Stakeholder Dashboard**: **React 19 + Vite + TypeScript** (Responsif untuk Desktop & Mobile Web LAN)

---

## Arsitektur Sistem

```text
+-----------------------------------+          +-----------------------------------+
|     UAV / Video Stream Source     |          |    Frontend Dashboard (React)     |
|  - uav_simulator.py (.mp4/sim/0)  |          |       http://localhost:5173       |
|  - Browser Webcam Simulator       |          |  - HarvestDashboard (HRI & Chart) |
+-----------------+-----------------+          |  - VideoStream + BBox Overlay     |
                  |                            |  - Export CSV & Laporan PDF       |
                  | WS /ws/stream              +-----------------+-----------------+
                  | (JPEG base64)                                ^
                  v                                              | WS /ws/detection
+-----------------------------------+                            | (Frame + Detections)
|     Backend Server (ElysiaJS)     |                            | & REST /api/*
|       http://localhost:3000       |----------------------------+
|  - WebSocket Relay & Broadcaster  |
|  - Session & HRI Aggregator       |          +-----------------------------------+
|  - SQLite Persistence (WAL Mode)  |--------->|     Database SQLite (Persisten)   |
+-----------------+-----------------+          |  backend/data/palm_detections.db  |
                  |                            |  - sessions                       |
                  | WS /ws/inference           |  - detection_events               |
                  | (Bidirectional JSON)       |  - session_summaries              |
                  v                            +-----------------------------------+
+-----------------------------------+
|   Python AI Inference Service     |
|       http://localhost:8000       |
|  - Model: YOLO11s-CBAM-WIoU       |
|  - ObjectTracker (IoU + Centroid) |
+-----------------------------------+
```

## Panduan Menjalankan Proyek (Step-by-Step)

### Prasyarat Sistem
Pastikan perangkat lunak berikut sudah terpasang di sistem Anda:
- **Python** `3.9` atau lebih baru (disarankan `3.10`–`3.11`)
- **Bun** `1.1+` (untuk menjalankan Backend ElysiaJS dan Frontend Vite)
- *(Opsional)* **Webcam** atau file video rekaman penerbangan UAV (`.mp4`) untuk pengujian streaming

---

### Langkah 1: Jalankan Python AI Inference Service (Port 8000)
Buka **terminal pertama**, masuk ke folder `inference`, siapkan *virtual environment*, pasang dependensi, lalu jalankan server FastAPI:

```bash
cd inference

# 1. Buat virtual environment
python -m venv .venv

# 2. Aktifkan virtual environment
# Windows (PowerShell / CMD):
.venv\Scripts\activate
# Linux / macOS:
# source .venv/bin/activate

# 3. Install seluruh dependensi Python
pip install -r requirements.txt

# 4. Jalankan layanan inferensi (otomatis memuat ../model/bestyolo11s_cbam_wiou.pt)
python main.py
```

> **Catatan Model:** Layanan otomatis memuat bobot `../model/bestyolo11s_cbam_wiou.pt` (5 kelas kematangan TBS) setelah menerapkan *monkey-patch* `CBAMAttention` dan `WIoUBboxLoss` dari `custom_yolo.py`. Jika file tersebut tidak ditemukan, sistem otomatis beralih ke `oil_palm_fruit_yolov11n.pt` atau mode *mock*.

Verifikasi layanan aktif:
- Health Check: `http://localhost:8000/health`
- Statistik Inferensi & Tracker: `http://localhost:8000/stats`

---

### Langkah 2: Jalankan Backend API & Database SQLite (Port 3000)
Buka **terminal kedua**, masuk ke folder `backend`, pasang dependensi, lalu jalankan server ElysiaJS:

```bash
cd backend

# 1. Install dependensi
bun install

# 2. Jalankan server dalam mode development (watch)
bun run dev
```

Saat pertama kali berjalan, backend akan:
1. Membuat database SQLite secara otomatis di `backend/data/palm_detections.db` dengan mode `WAL`.
2. Menghubungkan WebSocket keluar ke Python Inference Service (`ws://localhost:8000/ws/inference`) dengan mekanisme *auto-reconnect* setiap **3 detik**.

Verifikasi layanan aktif:
- API Index: `http://localhost:3000/`
- Health Check: `http://localhost:3000/api/health` (pastikan `"inference_connected": true`)

---

### Langkah 3: Jalankan Frontend Stakeholder Dashboard (Port 5173)
Buka **terminal ketiga**, masuk ke folder `frontend`, pasang dependensi, lalu jalankan server Vite:

```bash
cd frontend

# 1. Install dependensi
bun install

# 2. Jalankan frontend dev server (bind ke 0.0.0.0:5173)
bun run dev
```

Buka browser pada komputer Anda dan akses:
- **Dashboard Utama:** `http://localhost:5173`

---

### Langkah 4: Alirkan Video UAV / Kamera ke Sistem
Setelah ketiga service di atas berjalan, pilih salah satu dari dua cara berikut untuk mengirim aliran video:

#### Opsi A — Melalui CLI UAV Simulator (Disarankan untuk Pengujian Drone)
Buka **terminal keempat**, aktifkan `.venv`, dan jalankan `uav_simulator.py`:

```bash
cd inference
.venv\Scripts\activate

# 1. Menggunakan rekaman video penerbangan UAV (.mp4) pada 15 FPS:
python uav_simulator.py --source test_videos/uav_sawit_flight.mp4 --fps 15

# 2. Menggunakan simulasi penerbangan sintetis berbasis citra kebun sawit:
python uav_simulator.py --source sim --fps 15

# 3. Menggunakan webcam laptop/PC (index 0):
python uav_simulator.py --source 0 --fps 15

# 4. Menggunakan pola uji kalibrasi tanpa kamera:
python uav_simulator.py --source test --fps 15
```

*(Jika file `test_videos/uav_sawit_flight.mp4` belum ada, buat terlebih dahulu dengan menjalankan `python generate_uav_test_video.py`.)*

#### Opsi B — Langsung dari Browser UI (Webcam)
1. Buka `http://localhost:5173`.
2. Aktifkan sakelar **Simulator Kamera** di pojok kanan atas header.
3. Pada panel **UAV Video Simulator** di sidebar kanan, atur slider FPS (`1`–`30` FPS) lalu klik **Mulai Stream Webcam**.

---

### Langkah 5: Akses Multi-Perangkat via Wi-Fi / LAN (Smartphone & Tablet)
Backend (`:3000`) dan Frontend (`:5173`) sudah dikonfigurasi untuk menerima koneksi dari jaringan lokal (`0.0.0.0`), sehingga pekerja lapangan atau penguji dapat memantau dashboard langsung dari HP/Tablet:

1. Pastikan **Laptop Server** dan **Smartphone/Tablet** terhubung ke jaringan Wi-Fi yang sama.
2. Cek alamat IPv4 LAN laptop:
   - **Windows:** jalankan `ipconfig` di PowerShell/CMD, catat `IPv4 Address` adapter Wi-Fi (misal: `192.168.1.10`).
   - **Linux/macOS:** jalankan `ifconfig` atau `ip a`.
3. Buka browser di HP (Chrome / Safari) dan kunjungi:
   ```text
   http://<IP-LAN-LAPTOP>:5173
   # Contoh: [http://192.168.1.10:5173](http://192.168.1.10:5173)
   ```
4. Vite otomatis meneruskan (*proxy*) seluruh permintaan `/api/*` dan WebSocket `/ws/*` ke backend di port `3000`.

> **Catatan Izin Kamera Mobile:** Browser modern memblokir akses kamera (`getUserMedia`) pada koneksi HTTP non-localhost. Gunakan perangkat mobile sebagai **Viewer** (pemantau real-time), atau aktifkan flag `chrome://flags/#unsafely-treat-insecure-origin-as-secure` di Chrome Android jika ingin menyiarkan kamera HP.

---

## Fitur Utama & Dokumentasi Teknis (Terbaru — Step 10)

### 1. Model Deteksi Kustom `YOLO11s-CBAM-WIoU` (5 Kelas TBS)
Sistem menggunakan model kustom **YOLO11s** yang ditingkatkan dengan modul perhatian **CBAM (*Convolutional Block Attention Module*)** pada *backbone* dan *neck* serta fungsi kerugian bounding box **Wise-IoU v3 (`WIoUBboxLoss`)** (`model/yolo11s-cbam.yaml`, bobot `model/bestyolo11s_cbam_wiou.pt`).

| Kelas Model (`nc=5`) | Label Agronomi (UI) | Warna Semantik | Keterangan & Peran dalam Kalkulasi Panen |
|---|---|---|---|
| **`Ripe`** | Matang (Siap Panen) | `#ef4444` (Merah) | Tandan matang optimal siap panen (pembilang HRI) |
| **`Underripe`** | Mengkal (Hampir Matang) | `#f59e0b` (Kuning) | Mulai memerah, masuk total buah (`fruitTotal`) |
| **`Unripe`** | Mentah | `#3b82f6` (Biru) | Tandan muda belum siap panen, masuk `fruitTotal` |
| **`Abnormal`** | Abnormal / Rusak | `#6b7280` (Abu-abu) | Kelainan pertumbuhan/rusak, masuk `fruitTotal` |
| **`Flower`** | Bunga Sawit | `#a855f7` (Ungu) | Fase pembungaan (**dikecualikan** dari kalkulasi HRI) |

---

### 2. Deduplikasi Multi-Frame via Object Tracking (`ObjectTracker`)
Karena kamera UAV bergerak sepanjang blok perkebunan, tandan buah yang sama dapat muncul pada puluhan frame berurutan. Modul `inference/object_tracker.py` mencegah penghitungan ganda (*double-counting*):
- **Kriteria Pencocokan Hibrida**: Memasangkan deteksi baru ke *track* aktif jika **IoU >= 0.3** *atau* **jarak centroid Euclidean <= 80 piksel** (menangani pergerakan cepat UAV).
- **Penugasan Optimal 1-ke-1**: Menggunakan **Hungarian Algorithm** (`scipy.optimize.linear_sum_assignment`) dengan *fallback greedy matching*.
- **Siklus Hidup Track**: Setiap TBS baru diberi ID unik (`TRK-0001`, dst.) dengan `is_duplicate: false`; kemunculan berikutnya ditandai `is_duplicate: true`. Track yang keluar dari sudut pandang kamera dihapus otomatis setelah `max_age = 30` frame (~2 detik pada 15 FPS).

---

### 3. Dashboard Stakeholder & Harvest Readiness Index (HRI)
Antarmuka `HarvestDashboard.tsx` menyajikan ringkasan eksekutif yang mudah dipahami pekerja dan mandor kebun:
- **Kalkulasi Harvest Readiness Index (HRI)** berbasis TBS unik hasil deduplikasi:
  $$
  \text{HRI} = \frac{\text{Ripe}}{\text{Ripe} + \text{Underripe} + \text{Unripe} + \text{Abnormal}} \times 100\%
$$
- **Rekomendasi Panen Otomatis** (`HarvestRecommendation.tsx`) dengan slider ambang batas (*threshold*) terkonfigurasi (`30%`–`75%`, default `50%`–`60%` untuk status **Siap Panen**).
- **Visualisasi Grafik** (`ClassChart.tsx`): Mendukung mode **Diagram Batang** distribusi kelas dan **Tren Garis Waktu** interaktif.
- **Kontrol Sesi & Export Laporan**: Tombol **Sesi Baru**, **Selesaikan**, **Export CSV** (unduh data mentah deteksi beserta `track_id` & `is_duplicate`), dan **Laporan PDF** (halaman laporan siap cetak).

---

### 4. Persistensi Database SQLite (`bun:sqlite`)
Backend menyimpan seluruh riwayat monitoring secara lokal dan persisten di `backend/data/palm_detections.db` (`WAL` mode, *foreign keys* aktif) dengan 3 tabel utama (`backend/src/db.ts`):
1. `sessions` — Metadata sesi penerbangan UAV (`id`, `uav_id`, `lat`, `lon`, `started_at`, `ended_at`, `status`).
2. `detection_events` — Rekaman detail setiap deteksi per frame (`session_id`, `detected_at`, `track_id`, `label`, `confidence`, `x`, `y`, `w`, `h`, `is_duplicate`).
3. `session_summaries` — Rekapitulasi agregat per sesi (`total_tbs`, `unique_tbs`, jumlah per kelas, dan `harvest_readiness_pct`).

---

## Dokumentasi API & WebSocket

### 1. Backend ElysiaJS (`http://localhost:3000`)

#### REST Endpoints
| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/` | Informasi layanan API, status koneksi inferensi, dan daftar endpoint |
| `GET` | `/api/health` | Status kesehatan server backend dan koneksi ke layanan Python (`inference_connected`) |
| `GET` | `/api/stats` | Metrik total frame, total deteksi, jumlah viewer aktif, dan timestamp frame terakhir |
| `GET` | `/api/detection/latest` | Mengambil payload hasil deteksi TBS pada frame terakhir |
| `GET` | `/api/session/summary` | Rekapitulasi sesi aktif (total frame, deteksi mentah, `unique_detections`, distribusi 5 kelas, dan `harvest_readiness_index`) |
| `GET` | `/api/session/active` | Mengambil detail record sesi aktif dan ringkasannya dari SQLite |
| `POST` | `/api/session/start` | Memulai sesi monitoring baru (body opsional: `{ "uav_id": "UAV-01", "lat": 0.91, "lon": 101.45 }`) |
| `POST` | `/api/session/end` | Mengakhiri sesi aktif dan menyimpan ringkasan final ke SQLite (body opsional: `{ "session_id": "..." }`) |
| `GET` | `/api/sessions` | Daftar seluruh riwayat sesi monitoring beserta ringkasannya |
| `GET` | `/api/session/:id/summary` | Rekapitulasi detail dan jumlah deteksi unik untuk satu ID sesi spesifik |
| `GET` | `/api/export/:id/csv` | Mengunduh seluruh data `detection_events` sesi dalam format file `.csv` |
| `GET` | `/api/export/:id/pdf` | Menampilkan laporan HTML/PDF siap cetak untuk stakeholder kebun |

#### WebSocket Endpoints
| Endpoint | Arah & Fungsi |
|---|---|
| `ws://localhost:3000/ws/stream` | **Inbound Stream** — Menerima frame video JPEG base64 dari `uav_simulator.py` atau browser webcam (`{ "type": "frame", "data": "<base64>", "frame_id": "..." }`) |
| `ws://localhost:3000/ws/detection` | **Outbound Broadcast** (alias `/ws/view`) — Menyiarkan frame mentah (`type: "frame"`) dan hasil deteksi (`type: "detection_result"`) ke seluruh dashboard frontend secara paralel |
| `ws://localhost:3000/ws/inference` | **Inbound Inference** — Menerima hasil inferensi JSON langsung dari layanan Python |

---

### 2. Python AI Inference Service (`http://localhost:8000`)

| Method / Protocol | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/health` | Status server, nama file model yang dimuat, daftar kelas, FPS saat ini, dan statistik `ObjectTracker` |
| `GET` | `/stats` | Metrik performa inferensi (`frames_processed`, `avg_latency_ms`, `fps`, `uptime_seconds`, `tracker`) |
| `POST` | `/tracker/reset` | Mereset state `ObjectTracker` (*active tracks* dan penghitung ID) saat memulai sesi baru |
| `WebSocket` | `/ws/inference` | (Alias `/ws/infer`) Menerima frame base64 dan mengembalikan bounding box terdeduplikasi |

#### Contoh Skema JSON `detection_result`
```json
{
  "type": "detection_result",
  "frame_id": "uav-12-1732000000000",
  "detections": [
    {
      "label": "Ripe",
      "confidence": 0.924,
      "x": 145,
      "y": 92,
      "w": 78,
      "h": 74,
      "track_id": "TRK-0001",
      "is_duplicate": false
    }
  ],
  "latency_ms": 38.4,
  "fps": 15.0,
  "timestamp": 1732000000.123
}
```

---

## Struktur Folder Proyek

```text
code/
├── backend/                          # Backend API Bridge & SQLite (Bun + ElysiaJS)
│   ├── data/                         # File database SQLite (palm_detections.db, dibuat otomatis)
│   ├── src/
│   │   ├── models/
│   │   │   ├── detection.ts          # Model & transaksi batch tabel detection_events
│   │   │   └── session.ts            # Model sesi, kalkulasi HRI, & tabel session_summaries
│   │   ├── routes/
│   │   │   └── session.ts            # Endpoint manajemen sesi & export CSV/PDF
│   │   ├── db.ts                     # Inisialisasi SQLite (WAL mode) & migrasi skema
│   │   └── index.ts                  # Entry point server REST & WebSocket
│   ├── package.json
│   ├── tsconfig.json
│   └── test_api.ts                   # Pengujian integrasi REST, WebSocket, SQLite, & Deduplikasi
│
├── frontend/                         # Dashboard Monitoring Stakeholder (React 19 + Vite + TS)
│   ├── src/
│   │   ├── components/
│   │   │   ├── ClassChart.tsx        # Grafik batang & tren garis waktu 5 kelas CBAM
│   │   │   ├── DetectionHistory.tsx  # Tabel riwayat 50 deteksi frame terakhir
│   │   │   ├── DetectionPanel.tsx    # Daftar objek aktif beserta Track ID & status Baru/Duplikat
│   │   │   ├── HarvestDashboard.tsx  # Dashboard HRI, ringkasan sesi, kontrol sesi, & export
│   │   │   ├── HarvestRecommendation.tsx # Rekomendasi panen otomatis dengan slider threshold
│   │   │   ├── StatsCards.tsx        # Kartu metrik real-time (Frames, Deteksi, FPS, Latency)
│   │   │   ├── StatusBar.tsx         # Indikator status koneksi WebSocket & auto-reconnect
│   │   │   ├── UAVSimulator.tsx      # Simulator webcam langsung dari browser
│   │   │   └── VideoStream.tsx       # Canvas video live dengan overlay bounding box
│   │   ├── hooks/
│   │   │   └── useUAVStream.ts       # WebSocket client dengan dynamic LAN host & auto-reconnect
│   │   ├── utils/
│   │   │   └── labels.ts             # Definisi 5 kelas CBAM & pemetaan warna semantik
│   │   └── App.tsx                   # Layout utama aplikasi
│   ├── package.json
│   └── vite.config.ts                # Konfigurasi proxy /api & /ws ke port 3000
│
├── inference/                        # Layanan Inferensi AI & Simulator UAV (Python + FastAPI)
│   ├── test_images/                  # Sampel citra buah kelapa sawit
│   ├── test_videos/                  # Video simulasi penerbangan UAV (uav_sawit_flight.mp4)
│   ├── custom_yolo.py                # Implementasi CBAMAttention & WIoUBboxLoss (monkey-patch)
│   ├── generate_uav_test_video.py    # Generator video simulasi UAV dengan overlay OSD telemetry
│   ├── main.py                       # Server FastAPI + WebSocket inference + ObjectTracker
│   ├── object_tracker.py             # Algoritma tracking IoU + Centroid Distance (Hungarian)
│   ├── oil_palm_fruit_yolov11n.pt    # Bobot model fallback (YOLOv11n)
│   ├── requirements.txt              # Dependensi Python (FastAPI, Ultralytics, Torch, SciPy, dll.)
│   ├── results_step5.md              # Laporan evaluasi streaming & analisis domain gap
│   ├── results_step6.md              # Laporan pengujian multi-viewer LAN & ketahanan sistem
│   ├── test_integration.py           # Uji integrasi end-to-end Python <-> Elysia
│   ├── test_model.py                 # Uji inferensi model secara offline (gambar/video/webcam)
│   ├── test_multi_client_lan.py      # Uji siaran simultan multi-viewer (Laptop + HP + Tablet)
│   ├── test_tracker.py               # Unit test komprehensif untuk ObjectTracker
│   ├── test_uav_simulation.py        # Uji streaming UAV & benchmark domain gap
│   └── uav_simulator.py              # CLI simulator pengiriman frame UAV ke /ws/stream
│
├── model/                            # Arsitektur & Bobot Model Kustom
│   ├── bestyolo11s_cbam_wiou.pt      # Bobot terlatih YOLO11s-CBAM-WIoU (5 kelas TBS)
│   ├── custom_yolo.py                # Definisi modul CBAM & WIoU
│   └── yolo11s-cbam.yaml             # Konfigurasi arsitektur YOLO11s + CBAM (nc: 5)
│
├── issue.md                          # Roadmap teknis pengembangan Step 8–10
└── README.md                         # Dokumentasi utama proyek
```

---

## Panduan Pengujian & Verifikasi

### 1. Unit Test Object Tracker & Deduplikasi (Step 10)
Menguji perhitungan IoU, jarak centroid, penugasan Hungarian 1-ke-1, dan penghapusan *track* kedaluwarsa:
```bash
cd inference
.venv\Scripts\activate
python test_tracker.py
```

### 2. Pengujian End-to-End API, SQLite & Deduplikasi Backend
Pastikan **Backend ElysiaJS** (`port 3000`) sedang berjalan:
```bash
cd backend
bun test_api.ts
```

### 3. Pengujian Integrasi Python ke Backend
Pastikan **Python Inference** (`port 8000`) dan **Backend ElysiaJS** (`port 3000`) sedang berjalan:
```bash
cd inference
python test_integration.py
```

### 4. Pengujian Simulasi Stream UAV & Analisis Domain Gap (Step 5)
```bash
cd inference
# Evaluasi domain gap offline (ground-level vs aerial UAV):
python test_uav_simulation.py --domain-gap-only

# Uji streaming end-to-end 15 FPS + analisis domain gap:
python test_uav_simulation.py --duration 10 --fps 15
```

### 5. Pengujian Multi-Viewer Broadcast LAN (Step 6)
```bash
cd inference
python test_multi_client_lan.py --duration 5 --fps 15
```

### 6. Pengujian Model Offline (Gambar / Video / Webcam)
```bash
cd inference
python test_model.py --mode image --source test_images/
```

---

## Riwayat Tahapan Pengembangan

- **Step 1–4**: Arsitektur dasar ElysiaJS + Python FastAPI + React Dashboard real-time dan evaluasi awal YOLOv11.
- **Step 5–6**: Simulator penerbangan UAV (`uav_simulator.py`), analisis *domain gap* udara, dukungan akses multi-perangkat Wi-Fi/LAN (`0.0.0.0`), dan mekanisme *auto-reconnect* <= 3.5 detik.
- **Step 7**: Peningkatan model ke **YOLO11s-CBAM-WIoU** (`bestyolo11s_cbam_wiou.pt`) dengan 5 kelas kematangan TBS (`Ripe`, `Underripe`, `Unripe`, `Abnormal`, `Flower`).
- **Step 8**: Pembangunan **Dashboard Stakeholder** (`HarvestDashboard`, `ClassChart`, `HarvestRecommendation`) dengan kalkulasi *Harvest Readiness Index* (HRI) dan ambang batas panen dinamis.
- **Step 9**: Integrasi database persisten **SQLite** (`bun:sqlite`) untuk manajemen sesi monitoring (`start`/`end`), pencatatan event deteksi, dan export laporan **CSV** & **PDF**.
- **Step 10**: Implementasi **Deduplikasi Multi-Frame** via `ObjectTracker` (kombinasi IoU + jarak centroid dengan Hungarian Algorithm) untuk mencegah penghitungan ganda TBS saat drone bergerak.
