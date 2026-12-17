/*
  SmartSafe (JagaBox) - Firmware Kamera Bukti
  Board : AI-Thinker ESP32-CAM (OV2640), core Arduino-ESP32 >= 3.3.12
  Partition : "Huge APP"
  ================================================

  PERUBAHAN v1.0.3
    - Guard slot "uploading" dari v1.0.1 dipasang lagi: saat antrean penuh,
      slot yang sedang diupload tidak ikut dibuang (buffer-nya masih dipakai
      http.POST()).

  PERUBAHAN v1.0.2
    - Opsi CAMERA_ROTATE_180: gambar diputar 180 derajat langsung di sensor
      (set_vflip + set_hmirror). Tanpa beban CPU/RAM, ukuran JPEG tidak berubah.
    - STATUS menampilkan orientasi kamera.

  PERUBAHAN v1.0.1
    - TLS pakai CA bundle bawaan (useBuiltinCACertBundle), sama seperti firmware
      pendek yang heartbeat-nya terbukti jalan. Pinning ISRG Root X1 dihapus.
    - Baris secureClient.setTimeout(20) dihapus.
    - Error TLS (mbedTLS) dicetak kalau request gagal (status < 0).
    - Whoami tidak lagi dicoba tiap loop: jeda 30 detik antar percobaan.
    - Heartbeat mengirim applied_config_version seperti firmware pendek.
    - Jalur UART ke DevKit bisa dipilih: GPIO14/15 atau UART0 (GPIO1/3).

  PILIH ORIENTASI (CAMERA_VFLIP / CAMERA_HMIRROR di bawah):
    Tes dulu: foto kertas bertuliskan huruf "R".
      - Terbalik atas-bawah DAN kiri-kanan (diputar 180) -> VFLIP 1, HMIRROR 1
      - Hanya terbalik atas-bawah, huruf tetap terbaca    -> VFLIP 1, HMIRROR 0
      - Huruf terbaca seperti di cermin                   -> VFLIP 0, HMIRROR 1
    Rotasi 90 derajat TIDAK bisa di sensor; lakukan di server/web.

  PILIH JALUR UART (LINK_ON_UART0 di bawah):
    0 = DevKit D17 (TX2) -> CAM GPIO14, CAM GPIO15 -> DevKit D16 (RX2).
        Serial USB (GPIO1/3) tetap untuk log dan perintah uji.
    1 = DevKit RX2/TX2 disambung ke U0T/U0R kamera (GPIO1/3), seperti PCB 1.
        Semua log MATI (kalau tidak, log masuk ke DevKit sebagai sampah).
        Wajib: Tools > Core Debug Level = "None".
        Cabut ESP32-CAM dari socket saat flash.
    Cek kabel fisik dulu sebelum memilih.

  Perintah uji lewat Serial Monitor (hanya saat LINK_ON_UART0 = 0), 115200 baud:
    CAPTURE:PINTU | CAPTURE:GUNCANG | CAPTURE:AKSES | WHOAMI | HEARTBEAT | STATUS

  ALUR KE SERVER:
    1. Wi-Fi 2.4 GHz + NTP (UTC).
    2. GET  {API_BASE_URL}/device/whoami
    3. POST {API_BASE_URL}/device/heartbeat tiap 30 detik
    4. Perintah UART CAPTURE:<ALASAN> -> balas OK/ERR, ambil 3 foto JPEG VGA,
       antre di PSRAM, upload satu per satu dari task Core 0 ke
       POST {API_BASE_URL}/device/evidence
*/

#include "esp_camera.h"
#include <WiFi.h>
#include <WiFiClient.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <time.h>
#include "esp_system.h"
#include "esp_heap_caps.h"
#include "esp_log.h"
#include "secrets.h"

// =====================================================
// VERSI & PENGATURAN
// =====================================================

#define FIRMWARE_VERSION        "1.0.3"

// 0 = UART ke DevKit di GPIO14/15, 1 = UART ke DevKit di GPIO1/3 (UART0)
#define LINK_ON_UART0           0

#define CAM_UART_RX             14   // Terima dari ESP32 D17 (TX2), hanya jika LINK_ON_UART0 = 0
#define CAM_UART_TX             15   // Kirim ke ESP32 D16 (RX2),   hanya jika LINK_ON_UART0 = 0
#define CAM_UART_BAUD           115200

#define PIN_FLASH_LED           4    // LED putih flash (aktif HIGH)
#define PIN_STATUS_LED          33   // LED merah kecil (aktif LOW)
#define USE_FLASH_LED           1

// Orientasi gambar. VFLIP 1 + HMIRROR 1 = diputar 180 derajat.
#define CAMERA_VFLIP            1    // 1 = balik atas-bawah
#define CAMERA_HMIRROR          1    // 1 = balik kiri-kanan

#define PHOTOS_PER_ALARM        3
#define SHOT_INTERVAL_MS        250
#define MAX_PHOTO_BYTES         (300 * 1024)
#define PHOTO_QUEUE_CAPACITY    9

#define HEARTBEAT_INTERVAL_MS   30000UL
#define WHOAMI_RETRY_MS         30000UL
#define WIFI_RETRY_INTERVAL_MS  5000UL
#define HTTP_CONNECT_TIMEOUT_MS 10000
#define HTTP_READ_TIMEOUT_MS    20000

#define MIN_VALID_EPOCH         1767225600UL   // 2026-01-01T00:00:00Z

#ifndef ALLOW_INSECURE_LAB
#define ALLOW_INSECURE_LAB 0
#endif

#if LINK_ON_UART0
  #define LINK Serial
  #define LOGF(...) do {} while (0)
#else
  #define LINK Serial1
  #define LOGF(...) Serial.printf(__VA_ARGS__)
#endif

// =====================================================
// PIN KAMERA AI-THINKER ESP32-CAM (OV2640)
// =====================================================

#define PWDN_GPIO_NUM           32
#define RESET_GPIO_NUM          -1
#define XCLK_GPIO_NUM           0
#define SIOD_GPIO_NUM           26
#define SIOC_GPIO_NUM           27
#define Y9_GPIO_NUM             35
#define Y8_GPIO_NUM             34
#define Y7_GPIO_NUM             39
#define Y6_GPIO_NUM             36
#define Y5_GPIO_NUM             21
#define Y4_GPIO_NUM             19
#define Y3_GPIO_NUM             18
#define Y2_GPIO_NUM             5
#define VSYNC_GPIO_NUM          25
#define HREF_GPIO_NUM           23
#define PCLK_GPIO_NUM           22

// =====================================================
// STRUKTUR ANTREAN FOTO EVIDENCE
// =====================================================

struct PhotoJob {
  bool inUse;
  uint8_t *data;
  size_t len;
  char reason[12];
  char captureId[27];
  uint8_t sequence;
  char capturedAt[25];
  uint8_t attempts;
  unsigned long nextAttemptMs;
  unsigned long queuedAtMs;
  bool uploading;        // true selama buffer sedang dikirim; slot ini tidak boleh dibuang
};

static PhotoJob photoQueue[PHOTO_QUEUE_CAPACITY];
static SemaphoreHandle_t queueMutex = nullptr;

static Preferences prefs;
static uint32_t bootCounter = 0;
static uint32_t captureCounter = 0;

static bool cameraReady = false;
static bool ntpRequested = false;
static bool whoamiChecked = false;
static volatile bool triggerHeartbeatNow = false;
static volatile bool triggerWhoamiNow = false;

static String linkLineBuffer = "";
#if !LINK_ON_UART0
static String usbLineBuffer = "";
#endif

// =====================================================
// UTILITAS LOG & WAKTU
// =====================================================

void logInfo(const String &msg)  { LOGF("[%lu ms] [CAM-INFO] %s\n", millis(), msg.c_str()); }
void logWarn(const String &msg)  { LOGF("[%lu ms] [CAM-WARN] %s\n", millis(), msg.c_str()); }
void logError(const String &msg) { LOGF("[%lu ms] [CAM-ERR ] %s\n", millis(), msg.c_str()); }

bool isClockSynced() {
  return time(nullptr) >= (time_t)MIN_VALID_EPOCH;
}

void formatIsoUtcNow(char *out, size_t outSize) {
  out[0] = '\0';
  time_t nowSec = time(nullptr);
  if (nowSec < (time_t)MIN_VALID_EPOCH) return;
  struct tm tmUtc;
  gmtime_r(&nowSec, &tmUtc);
  strftime(out, outSize, "%Y-%m-%dT%H:%M:%SZ", &tmUtc);
}

bool isPlaceholderConfig() {
  String ssid = String(WIFI_SSID);
  String token = String(DEVICE_TOKEN);
  String url = String(API_BASE_URL);
  return ssid == "your-wifi-name" ||
         ssid.length() == 0 ||
         token == "paste-the-esp32-cam-token-shown-once-here" ||
         !token.startsWith("jbx_dev_") ||
         url.indexOf("your-domain") >= 0;
}

String normalizedApiBase() {
  String base = String(API_BASE_URL);
  base.trim();
  while (base.endsWith("/")) base.remove(base.length() - 1);
  return base;
}

void logTlsError(WiFiClientSecure &secureClient, const char *what, int status) {
  char err[128] = {0};
  int code = secureClient.lastError(err, sizeof(err));
  LOGF("[%lu ms] [CAM-WARN] %s gagal (status %d) | TLS err %d: %s\n",
       millis(), what, status, code, err[0] ? err : "-");
}

const char *orientationLabel() {
#if CAMERA_VFLIP && CAMERA_HMIRROR
  return "diputar 180";
#elif CAMERA_VFLIP
  return "vflip saja";
#elif CAMERA_HMIRROR
  return "hmirror saja";
#else
  return "normal";
#endif
}

// =====================================================
// GENERATOR ULID 26 KARAKTER (Crockford Base32)
// =====================================================

static const char CROCKFORD_B32[] = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

void generateUlid(char out[27]) {
  uint64_t tsMs = 0;
  struct timeval tv;
  if (gettimeofday(&tv, nullptr) == 0 && tv.tv_sec >= (time_t)MIN_VALID_EPOCH) {
    tsMs = ((uint64_t)tv.tv_sec * 1000ULL) + ((uint64_t)(tv.tv_usec / 1000));
  } else {
    captureCounter++;
    tsMs = ((uint64_t)bootCounter << 24) ^ (uint64_t)millis() ^ ((uint64_t)captureCounter << 12);
  }

  for (int i = 0; i < 10; i++) {
    out[i] = CROCKFORD_B32[(tsMs >> (45 - i * 5)) & 0x1F];
  }

  uint8_t rnd[10];
  for (int i = 0; i < 10; i += 4) {
    uint32_t r = esp_random();
    rnd[i] = (r >> 24) & 0xFF;
    rnd[i + 1] = (r >> 16) & 0xFF;
    if (i + 2 < 10) rnd[i + 2] = (r >> 8) & 0xFF;
    if (i + 3 < 10) rnd[i + 3] = r & 0xFF;
  }

  uint64_t hi = ((uint64_t)rnd[0] << 32) | ((uint64_t)rnd[1] << 24) |
                ((uint64_t)rnd[2] << 16) | ((uint64_t)rnd[3] << 8) | (uint64_t)rnd[4];
  uint64_t lo = ((uint64_t)rnd[5] << 32) | ((uint64_t)rnd[6] << 24) |
                ((uint64_t)rnd[7] << 16) | ((uint64_t)rnd[8] << 8) | (uint64_t)rnd[9];

  for (int i = 0; i < 8; i++) {
    out[10 + i] = CROCKFORD_B32[(hi >> (35 - i * 5)) & 0x1F];
    out[18 + i] = CROCKFORD_B32[(lo >> (35 - i * 5)) & 0x1F];
  }
  out[26] = '\0';
}

// =====================================================
// INISIALISASI KAMERA OV2640
// =====================================================

bool initCamera() {
  camera_config_t config = {};
  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer = LEDC_TIMER_0;
  config.pin_d0 = Y2_GPIO_NUM;
  config.pin_d1 = Y3_GPIO_NUM;
  config.pin_d2 = Y4_GPIO_NUM;
  config.pin_d3 = Y5_GPIO_NUM;
  config.pin_d4 = Y6_GPIO_NUM;
  config.pin_d5 = Y7_GPIO_NUM;
  config.pin_d6 = Y8_GPIO_NUM;
  config.pin_d7 = Y9_GPIO_NUM;
  config.pin_xclk = XCLK_GPIO_NUM;
  config.pin_pclk = PCLK_GPIO_NUM;
  config.pin_vsync = VSYNC_GPIO_NUM;
  config.pin_href = HREF_GPIO_NUM;
  config.pin_sccb_sda = SIOD_GPIO_NUM;
  config.pin_sccb_scl = SIOC_GPIO_NUM;
  config.pin_pwdn = PWDN_GPIO_NUM;
  config.pin_reset = RESET_GPIO_NUM;
  config.xclk_freq_hz = 20000000;
  config.pixel_format = PIXFORMAT_JPEG;
  config.frame_size = FRAMESIZE_VGA;
  config.jpeg_quality = 12;

  if (psramFound()) {
    config.fb_count = 2;
    config.fb_location = CAMERA_FB_IN_PSRAM;
    config.grab_mode = CAMERA_GRAB_LATEST;
  } else {
    config.fb_count = 1;
    config.fb_location = CAMERA_FB_IN_DRAM;
    config.grab_mode = CAMERA_GRAB_WHEN_EMPTY;
  }

  esp_err_t err = esp_camera_init(&config);
  if (err != ESP_OK) {
    LOGF("[%lu ms] [CAM-ERR ] esp_camera_init gagal: 0x%x\n", millis(), err);
    return false;
  }

  sensor_t *s = esp_camera_sensor_get();
  if (s != nullptr) {
    s->set_framesize(s, FRAMESIZE_VGA);
    s->set_quality(s, 12);
    // Orientasi diatur di sensor (sebelum encode JPEG): tanpa beban CPU/RAM
    s->set_vflip(s, CAMERA_VFLIP);
    s->set_hmirror(s, CAMERA_HMIRROR);
  }

  // Buang beberapa frame awal agar pengaturan orientasi sudah berlaku
  for (int i = 0; i < 2; i++) {
    camera_fb_t *warm = esp_camera_fb_get();
    if (warm != nullptr) esp_camera_fb_return(warm);
  }
  return true;
}

// =====================================================
// MANAJEMEN ANTREAN FOTO
// =====================================================

void freePhotoSlot(int idx) {
  if (photoQueue[idx].data != nullptr) {
    free(photoQueue[idx].data);
    photoQueue[idx].data = nullptr;
  }
  photoQueue[idx].len = 0;
  photoQueue[idx].inUse = false;
  photoQueue[idx].uploading = false;
}

int countQueuedPhotos() {
  int count = 0;
  if (xSemaphoreTake(queueMutex, pdMS_TO_TICKS(100)) == pdTRUE) {
    for (int i = 0; i < PHOTO_QUEUE_CAPACITY; i++) {
      if (photoQueue[i].inUse) count++;
    }
    xSemaphoreGive(queueMutex);
  }
  return count;
}

bool enqueuePhoto(const uint8_t *bytes, size_t len, const char *reason,
                  const char *captureId, uint8_t sequence, const char *capturedAt) {
  uint8_t *copy = nullptr;
  if (psramFound()) copy = (uint8_t *)ps_malloc(len);
  if (copy == nullptr) copy = (uint8_t *)malloc(len);
  if (copy == nullptr) {
    logError("Gagal alokasi memori untuk buffer foto");
    return false;
  }
  memcpy(copy, bytes, len);

  if (xSemaphoreTake(queueMutex, pdMS_TO_TICKS(200)) != pdTRUE) {
    free(copy);
    return false;
  }

  int slot = -1;
  for (int i = 0; i < PHOTO_QUEUE_CAPACITY; i++) {
    if (!photoQueue[i].inUse) { slot = i; break; }
  }

  // Antrean penuh: ganti foto tertua agar alarm baru tetap tersimpan.
  // Slot yang sedang diupload dilewati: buffer-nya masih dibaca oleh http.POST().
  if (slot < 0) {
    int oldest = -1;
    for (int i = 0; i < PHOTO_QUEUE_CAPACITY; i++) {
      if (photoQueue[i].uploading) continue;
      if (oldest < 0 || (long)(photoQueue[i].queuedAtMs - photoQueue[oldest].queuedAtMs) < 0) oldest = i;
    }
    if (oldest < 0) {
      xSemaphoreGive(queueMutex);
      free(copy);
      logError("Antrean penuh dan semua slot sedang diupload, foto baru dilewati");
      return false;
    }
    logWarn("Antrean penuh, membuang foto tertua yang belum terkirim");
    freePhotoSlot(oldest);
    slot = oldest;
  }

  PhotoJob &job = photoQueue[slot];
  job.inUse = true;
  job.data = copy;
  job.len = len;
  strncpy(job.reason, reason, sizeof(job.reason) - 1);
  job.reason[sizeof(job.reason) - 1] = '\0';
  strncpy(job.captureId, captureId, sizeof(job.captureId) - 1);
  job.captureId[sizeof(job.captureId) - 1] = '\0';
  job.sequence = sequence;
  strncpy(job.capturedAt, capturedAt, sizeof(job.capturedAt) - 1);
  job.capturedAt[sizeof(job.capturedAt) - 1] = '\0';
  job.attempts = 0;
  job.nextAttemptMs = millis();
  job.queuedAtMs = millis();
  job.uploading = false;

  xSemaphoreGive(queueMutex);
  return true;
}

// =====================================================
// PENGAMBILAN 3 FOTO ALARM
// =====================================================

bool captureAlarmBurst(const char *reason) {
  if (!cameraReady) {
    logError("Kamera tidak siap, tidak dapat mengambil foto");
    return false;
  }

  char captureId[27];
  generateUlid(captureId);
  LOGF("[%lu ms] [CAMERA] Burst %d foto | Alasan: %s | Capture-Id: %s\n",
       millis(), PHOTOS_PER_ALARM, reason, captureId);

  // Buang frame lama agar foto pertama benar-benar baru
  camera_fb_t *stale = esp_camera_fb_get();
  if (stale != nullptr) esp_camera_fb_return(stale);

#if USE_FLASH_LED
  digitalWrite(PIN_FLASH_LED, HIGH);
  delay(60);
#endif

  int capturedCount = 0;
  for (uint8_t seq = 1; seq <= PHOTOS_PER_ALARM; seq++) {
    if (seq > 1) delay(SHOT_INTERVAL_MS);

    camera_fb_t *fb = esp_camera_fb_get();
    if (fb == nullptr) {
      LOGF("[%lu ms] [CAM-ERR ] Gagal mengambil frame #%u\n", millis(), seq);
      continue;
    }

    char capturedIso[25];
    formatIsoUtcNow(capturedIso, sizeof(capturedIso));

    LOGF("[%lu ms] [CAMERA] Foto #%u/%u | fb->len = %u bytes (%.1f KB) | %ux%u\n",
         millis(), seq, PHOTOS_PER_ALARM, (unsigned)fb->len, fb->len / 1024.0f,
         (unsigned)fb->width, (unsigned)fb->height);

    bool validJpeg = fb->len >= 4 &&
                     fb->len <= MAX_PHOTO_BYTES &&
                     fb->buf[0] == 0xFF && fb->buf[1] == 0xD8 &&
                     fb->buf[fb->len - 2] == 0xFF && fb->buf[fb->len - 1] == 0xD9;

    if (!validJpeg) {
      LOGF("[%lu ms] [CAM-ERR ] Frame #%u dilewati (bukan JPEG utuh atau > 300 KB: %u bytes)\n",
           millis(), seq, (unsigned)fb->len);
      esp_camera_fb_return(fb);
      continue;
    }

    if (enqueuePhoto(fb->buf, fb->len, reason, captureId, seq, capturedIso)) capturedCount++;
    esp_camera_fb_return(fb);
  }

#if USE_FLASH_LED
  digitalWrite(PIN_FLASH_LED, LOW);
#endif

  return capturedCount > 0;
}

// =====================================================
// PARSER PERINTAH UART & USB
// =====================================================

void handleCommand(String line, Stream &replyStream, bool fromLink) {
  line.trim();
  if (line.length() == 0) return;

  LOGF("[%lu ms] [%s] Perintah masuk: %s\n", millis(), fromLink ? "UART" : "USB", line.c_str());

  if (line == "CAPTURE:PINTU" || line == "CAPTURE:GUNCANG" || line == "CAPTURE:AKSES") {
    String reason = line.substring(8);
    bool ok = captureAlarmBurst(reason.c_str());
    replyStream.println(ok ? "OK" : "ERR");
    return;
  }

  // Kompatibilitas: "CAPTURE" tanpa alasan dianggap PINTU
  if (line == "CAPTURE") {
    logWarn("Menerima 'CAPTURE' tanpa alasan; memakai fallback 'PINTU'");
    bool ok = captureAlarmBurst("PINTU");
    replyStream.println(ok ? "OK" : "ERR");
    return;
  }

  // Di jalur DevKit, baris selain CAPTURE diabaikan diam-diam
  // (mencegah balasan ERR untuk sampah boot/log dari DevKit)
  if (fromLink) return;

#if !LINK_ON_UART0
  if (line.equalsIgnoreCase("WHOAMI")) {
    triggerWhoamiNow = true;
    Serial.println("[USB] Menjadwalkan GET /device/whoami...");
    return;
  }
  if (line.equalsIgnoreCase("HEARTBEAT")) {
    triggerHeartbeatNow = true;
    Serial.println("[USB] Menjadwalkan POST /device/heartbeat...");
    return;
  }
  if (line.equalsIgnoreCase("STATUS")) {
    Serial.println("========== STATUS ESP32-CAM ==========");
    Serial.printf("Firmware   : %s\n", FIRMWARE_VERSION);
    Serial.printf("Kamera     : %s (PSRAM: %s)\n", cameraReady ? "SIAP" : "ERROR", psramFound() ? "ADA" : "TIDAK ADA");
    Serial.printf("Orientasi  : %s (vflip=%d, hmirror=%d)\n", orientationLabel(), CAMERA_VFLIP, CAMERA_HMIRROR);
    if (WiFi.status() == WL_CONNECTED) {
      Serial.printf("Wi-Fi      : %s (RSSI: %d dBm)\n", WiFi.localIP().toString().c_str(), WiFi.RSSI());
    } else {
      Serial.println("Wi-Fi      : TERPUTUS");
    }
    Serial.printf("NTP Sync   : %s\n", isClockSynced() ? "OK" : "BELUM");
    Serial.printf("Whoami     : %s\n", whoamiChecked ? "OK" : "BELUM");
    Serial.printf("Antrean    : %d/%d foto menunggu upload\n", countQueuedPhotos(), PHOTO_QUEUE_CAPACITY);
    Serial.printf("Free Heap  : %lu bytes | Free PSRAM: %lu bytes\n",
                  (unsigned long)ESP.getFreeHeap(), (unsigned long)ESP.getFreePsram());
    Serial.println("======================================");
    return;
  }
  logWarn("Perintah tidak dikenal. Gunakan CAPTURE:PINTU | CAPTURE:GUNCANG | CAPTURE:AKSES | WHOAMI | HEARTBEAT | STATUS");
#endif
}

void pollStreamLines(Stream &stream, String &buffer, bool fromLink) {
  while (stream.available() > 0) {
    char c = (char)stream.read();
    if (c == '\r') continue;
    if (c == '\n') {
      String completed = buffer;
      buffer = "";
      handleCommand(completed, stream, fromLink);
    } else if (buffer.length() < 64) {
      buffer += c;
    } else {
      buffer = "";   // baris terlalu panjang, buang
    }
  }
}

// =====================================================
// KLIEN HTTPS KE API JAGABOX
// =====================================================

bool beginApiRequest(HTTPClient &http, WiFiClient &plainClient,
                     WiFiClientSecure &secureClient, const String &path) {
  String url = normalizedApiBase() + path;

  if (url.startsWith("https://")) {
#if ALLOW_INSECURE_LAB
    secureClient.setInsecure();
#else
    secureClient.useBuiltinCACertBundle();   // sama dengan firmware pendek yang terbukti jalan
#endif
    if (!http.begin(secureClient, url)) return false;
  } else if (url.startsWith("http://")) {
#if ALLOW_INSECURE_LAB
    if (!http.begin(plainClient, url)) return false;
#else
    logError("HTTP polos ditolak (ALLOW_INSECURE_LAB = 0). Gunakan https://");
    return false;
#endif
  } else {
    logError("API_BASE_URL harus diawali https:// (atau http:// saat uji lokal)");
    return false;
  }

  http.setConnectTimeout(HTTP_CONNECT_TIMEOUT_MS);
  http.setTimeout(HTTP_READ_TIMEOUT_MS);
  http.addHeader("Authorization", String("Bearer ") + DEVICE_TOKEN);
  return true;
}

unsigned long backoffDelayMs(uint8_t attempts, int retryAfterHeaderSec) {
  if (retryAfterHeaderSec > 0) {
    unsigned long waitMs = (unsigned long)retryAfterHeaderSec * 1000UL;
    return waitMs > 300000UL ? 300000UL : waitMs;
  }
  if (attempts <= 1) return 5000UL;
  if (attempts == 2) return 15000UL;
  if (attempts == 3) return 30000UL;
  return 60000UL;
}

void sendWhoamiCheck() {
  HTTPClient http;
  WiFiClient plainClient;
  WiFiClientSecure secureClient;

  if (!beginApiRequest(http, plainClient, secureClient, "/device/whoami")) return;

  int status = http.GET();
  String body = status > 0 ? http.getString() : "";
  http.end();

  if (status == 200) {
    whoamiChecked = true;
    logInfo("Identitas perangkat terverifikasi (/device/whoami): " + body);
  } else if (status == 401) {
    logError("Device Key ditolak (401). Pastikan DEVICE_TOKEN di secrets.h = key aktif ESP32-CAM.");
  } else if (status < 0) {
    logTlsError(secureClient, "GET /device/whoami", status);
  } else {
    LOGF("[%lu ms] [CAM-WARN] GET /device/whoami gagal (HTTP %d) %s\n", millis(), status, body.c_str());
  }
}

void sendHeartbeat() {
  HTTPClient http;
  WiFiClient plainClient;
  WiFiClientSecure secureClient;

  if (!beginApiRequest(http, plainClient, secureClient, "/device/heartbeat")) return;
  http.addHeader("Content-Type", "application/json");

  int rssi = WiFi.RSSI();
  if (rssi > 0) rssi = 0;
  if (rssi < -127) rssi = -127;
  unsigned long uptimeSec = millis() / 1000UL;

  char payload[160];
  snprintf(payload, sizeof(payload),
           "{\"firmware_version\":\"%s\",\"rssi_dbm\":%d,\"uptime_s\":%lu,\"applied_config_version\":0}",
           FIRMWARE_VERSION, rssi, uptimeSec);

  int status = http.POST((uint8_t *)payload, strlen(payload));
  String body = (status > 0 && status != 200) ? http.getString() : "";
  http.end();

  if (status == 200) {
    digitalWrite(PIN_STATUS_LED, LOW);   // kedip singkat tanda heartbeat sukses
    delay(30);
    digitalWrite(PIN_STATUS_LED, HIGH);
    LOGF("[%lu ms] [HEARTBEAT] OK (200) | RSSI: %d dBm | Uptime: %lu s\n", millis(), rssi, uptimeSec);
  } else if (status == 401) {
    logError("Heartbeat ditolak (401): cek DEVICE_TOKEN di secrets.h");
  } else if (status < 0) {
    logTlsError(secureClient, "POST /device/heartbeat", status);
  } else {
    LOGF("[%lu ms] [CAM-WARN] Heartbeat gagal (HTTP %d) %s\n", millis(), status, body.c_str());
  }
}

void processOneQueuedPhoto() {
  int selectedSlot = -1;
  PhotoJob snapshot = {};

  unsigned long nowMs = millis();
  if (xSemaphoreTake(queueMutex, pdMS_TO_TICKS(100)) == pdTRUE) {
    for (int i = 0; i < PHOTO_QUEUE_CAPACITY; i++) {
      if (!photoQueue[i].inUse) continue;
      if ((long)(nowMs - photoQueue[i].nextAttemptMs) < 0) continue;
      if (selectedSlot < 0 ||
          (long)(photoQueue[i].queuedAtMs - photoQueue[selectedSlot].queuedAtMs) < 0) {
        selectedSlot = i;
      }
    }
    if (selectedSlot >= 0) {
      snapshot = photoQueue[selectedSlot];
      // Kunci slot selama upload agar enqueuePhoto() tidak mem-free buffer ini
      photoQueue[selectedSlot].uploading = true;
    }
    xSemaphoreGive(queueMutex);
  }

  if (selectedSlot < 0) return;
  if (snapshot.data == nullptr) {
    xSemaphoreTake(queueMutex, portMAX_DELAY);
    photoQueue[selectedSlot].uploading = false;
    xSemaphoreGive(queueMutex);
    return;
  }

  HTTPClient http;
  WiFiClient plainClient;
  WiFiClientSecure secureClient;
  const char *collectKeys[] = { "Retry-After" };

  if (!beginApiRequest(http, plainClient, secureClient, "/device/evidence")) {
    // Ditunggu sampai mutex didapat: flag uploading wajib dilepas, kalau tidak slot terkunci selamanya
    xSemaphoreTake(queueMutex, portMAX_DELAY);
    if (photoQueue[selectedSlot].inUse &&
        strcmp(photoQueue[selectedSlot].captureId, snapshot.captureId) == 0 &&
        photoQueue[selectedSlot].sequence == snapshot.sequence) {
      photoQueue[selectedSlot].attempts++;
      photoQueue[selectedSlot].nextAttemptMs = millis() + 30000UL;
    }
    photoQueue[selectedSlot].uploading = false;
    xSemaphoreGive(queueMutex);
    return;
  }

  http.collectHeaders(collectKeys, 1);
  http.addHeader("Content-Type", "image/jpeg");
  http.addHeader("X-Alarm-Reason", snapshot.reason);
  http.addHeader("X-Capture-Id", snapshot.captureId);
  http.addHeader("X-Photo-Sequence", String(snapshot.sequence));
  if (snapshot.capturedAt[0] != '\0') http.addHeader("X-Captured-At", snapshot.capturedAt);

  // snapshot.data dipakai di luar mutex. Aman karena slot ini ditandai uploading,
  // sehingga enqueuePhoto() tidak akan membuangnya selama upload berjalan.
  int status = http.POST(snapshot.data, snapshot.len);
  int retryAfterSec = http.header("Retry-After").toInt();
  if (status < 0) logTlsError(secureClient, "POST /device/evidence", status);
  http.end();

  // Ditunggu sampai mutex didapat: hasil upload dan flag uploading tidak boleh hilang
  xSemaphoreTake(queueMutex, portMAX_DELAY);

  bool sameJob = photoQueue[selectedSlot].inUse &&
                 strcmp(photoQueue[selectedSlot].captureId, snapshot.captureId) == 0 &&
                 photoQueue[selectedSlot].sequence == snapshot.sequence;
  if (!sameJob) {
    photoQueue[selectedSlot].uploading = false;
    xSemaphoreGive(queueMutex);
    return;
  }

  if (status >= 200 && status < 300) {
    LOGF("[%lu ms] [UPLOAD] Sukses (%d) | %s | Capture-Id: %s | Foto #%u (%u bytes)\n",
         millis(), status, snapshot.reason, snapshot.captureId, snapshot.sequence, (unsigned)snapshot.len);
    freePhotoSlot(selectedSlot);
  } else if (status == 400 || status == 413 || status == 415 || status == 422) {
    LOGF("[%lu ms] [CAM-ERR ] Foto ditolak permanen (HTTP %d), dihapus | %s #%u\n",
         millis(), status, snapshot.captureId, snapshot.sequence);
    freePhotoSlot(selectedSlot);
  } else if (status == 403) {
    logError("Upload ditolak 403: token milik ESP32 Controller, bukan ESP32-CAM. Flash ulang dengan key ESP32-CAM.");
    freePhotoSlot(selectedSlot);
  } else {
    // 401, 429, 5xx, atau error jaringan (< 0): simpan & ulangi
    photoQueue[selectedSlot].attempts++;
    unsigned long waitMs = backoffDelayMs(photoQueue[selectedSlot].attempts, retryAfterSec);
    photoQueue[selectedSlot].nextAttemptMs = millis() + waitMs;
    LOGF("[%lu ms] [CAM-WARN] Upload tertunda (HTTP %d), percobaan ke-%u, ulang dalam %lu dtk | %s #%u\n",
         millis(), status, photoQueue[selectedSlot].attempts, waitMs / 1000UL,
         snapshot.captureId, snapshot.sequence);
    photoQueue[selectedSlot].uploading = false;
  }

  xSemaphoreGive(queueMutex);
}

// =====================================================
// TASK JARINGAN DI CORE 0
// =====================================================

void networkWorkerTask(void *param) {
  (void)param;
  unsigned long lastWifiAttemptMs = 0;
  unsigned long lastHeartbeatMs = millis() - HEARTBEAT_INTERVAL_MS;
  unsigned long lastWhoamiMs = millis() - WHOAMI_RETRY_MS;

  for (;;) {
    if (isPlaceholderConfig()) {
      vTaskDelay(pdMS_TO_TICKS(5000));
      continue;
    }

    if (WiFi.status() != WL_CONNECTED) {
      unsigned long nowMs = millis();
      if (nowMs - lastWifiAttemptMs >= WIFI_RETRY_INTERVAL_MS) {
        lastWifiAttemptMs = nowMs;
        logInfo(String("Menghubungkan ke Wi-Fi: ") + WIFI_SSID);
        WiFi.reconnect();
      }
      vTaskDelay(pdMS_TO_TICKS(500));
      continue;
    }

    if (!ntpRequested) {
      ntpRequested = true;
      configTime(0, 0, "pool.ntp.org", "time.google.com");
      logInfo("Wi-Fi terhubung (" + WiFi.localIP().toString() + "), menyinkronkan NTP...");
    }

    unsigned long nowMs = millis();

    // Whoami: sekali di awal, lalu ulang tiap 30 dtk sampai berhasil (bukan tiap loop)
    if (triggerWhoamiNow || (!whoamiChecked && nowMs - lastWhoamiMs >= WHOAMI_RETRY_MS)) {
      triggerWhoamiNow = false;
      lastWhoamiMs = nowMs;
      sendWhoamiCheck();
    }

    nowMs = millis();
    if (triggerHeartbeatNow || (nowMs - lastHeartbeatMs >= HEARTBEAT_INTERVAL_MS)) {
      triggerHeartbeatNow = false;
      lastHeartbeatMs = nowMs;
      sendHeartbeat();
    }

    processOneQueuedPhoto();
    vTaskDelay(pdMS_TO_TICKS(100));
  }
}

// =====================================================
// SETUP & LOOP UTAMA
// =====================================================

void setup() {
#if LINK_ON_UART0
  esp_log_level_set("*", ESP_LOG_NONE);
  Serial.begin(CAM_UART_BAUD);
  Serial.setDebugOutput(false);
#else
  Serial.begin(115200);
  Serial1.begin(CAM_UART_BAUD, SERIAL_8N1, CAM_UART_RX, CAM_UART_TX);
#endif

  pinMode(PIN_FLASH_LED, OUTPUT);
  digitalWrite(PIN_FLASH_LED, LOW);
  pinMode(PIN_STATUS_LED, OUTPUT);
  digitalWrite(PIN_STATUS_LED, HIGH);   // aktif LOW -> mati

  delay(400);

  LOGF("\n==========================================\n");
  LOGF("     SMARTSAFE ESP32-CAM - STARTUP\n");
  LOGF("==========================================\n");
  LOGF("[SYSTEM] Firmware : %s\n", FIRMWARE_VERSION);
  LOGF("[SYSTEM] Chip     : %s | PSRAM: %s (%lu bytes)\n",
       ESP.getChipModel(), psramFound() ? "OK" : "TIDAK TERDETEKSI",
       (unsigned long)ESP.getFreePsram());

  // Penghitung boot di NVS untuk keunikan ULID sebelum NTP sinkron
  prefs.begin("jagabox-cam", false);
  bootCounter = prefs.getUInt("boots", 0) + 1;
  prefs.putUInt("boots", bootCounter);
  prefs.end();

  queueMutex = xSemaphoreCreateMutex();
  memset(photoQueue, 0, sizeof(photoQueue));

  cameraReady = initCamera();
  if (cameraReady) {
    LOGF("[%lu ms] [CAM-INFO] Kamera OV2640 siap (VGA 640x480, JPEG quality 12, orientasi: %s)\n",
         millis(), orientationLabel());
  } else {
    logError("Kamera gagal diinisialisasi! Periksa pita fleksibel OV2640 dan catu daya 5V.");
    for (int i = 0; i < 6; i++) { digitalWrite(PIN_STATUS_LED, i % 2); delay(150); }
    digitalWrite(PIN_STATUS_LED, HIGH);
  }

#if LINK_ON_UART0
  // (log mati) jalur DevKit di UART0 GPIO1/3
#else
  LOGF("[UART] Jalur DevKit di RX=GPIO%d, TX=GPIO%d (%d baud)\n", CAM_UART_RX, CAM_UART_TX, CAM_UART_BAUD);
#endif

  if (isPlaceholderConfig()) {
    logWarn("secrets.h masih berisi nilai contoh! Isi WIFI_SSID, WIFI_PASS, API_BASE_URL, dan DEVICE_TOKEN.");
  } else {
    WiFi.mode(WIFI_STA);
    WiFi.setSleep(false);
    WiFi.setAutoReconnect(true);
    WiFi.begin(WIFI_SSID, WIFI_PASS);
  }

  // HTTPS di Core 0 agar pembacaan UART di loop() tidak terblokir
  xTaskCreatePinnedToCore(networkWorkerTask, "cam_net_worker", 12288, nullptr, 1, nullptr, 0);
}

void loop() {
  pollStreamLines(LINK, linkLineBuffer, true);
#if !LINK_ON_UART0
  pollStreamLines(Serial, usbLineBuffer, false);
#endif
  delay(5);
}