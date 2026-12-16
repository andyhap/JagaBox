/*
  SmartSafe (JagaBox) - Firmware Kamera Bukti
  Board : AI-Thinker ESP32-CAM (OV2640)
  ================================================

  WIRING KE ESP32 CONTROLLER (UART):
    ESP32 DevKit D17 (TX2) -> ESP32-CAM GPIO14 (RX)
    ESP32-CAM GPIO15 (TX)  -> ESP32 DevKit D16 (RX2)
    GND                    -> GND bersama
    5V                     -> Step-down 5V stabil (minimal 1A-2A)

  CATATAN PENTING HARDWARE:
    - Slot MicroSD berbagi jalur GPIO14 & GPIO15 dengan UART,
      sehingga kartu SD TIDAK digunakan.
    - Saat flash melalui USB-TTL (FTDI) ke U0R (GPIO3) & U0T (GPIO1),
      hubungkan IO0 ke GND lalu tekan RST. Setelah selesai upload,
      lepas IO0 dari GND dan tekan RST.
    - Serial Monitor USB berjalan di 115200 baud. Anda juga dapat
      mengetik perintah uji langsung di Serial Monitor:
        CAPTURE:PINTU
        CAPTURE:GUNCANG
        CAPTURE:AKSES
        WHOAMI
        HEARTBEAT
        STATUS

  ALUR KERJA KE SERVER (api-contracts.md & device-communication.md):
    1. Wi-Fi 2.4 GHz tersambung + sinkronisasi jam NTP (UTC).
    2. Cek identitas awal: GET  {API_BASE_URL}/device/whoami
    3. Heartbeat tiap 30 dtk: POST {API_BASE_URL}/device/heartbeat
    4. Saat menerima perintah UART dari ESP32 Controller:
         CAPTURE:PINTU   | CAPTURE:GUNCANG | CAPTURE:AKSES
       Kamera membalas "OK" (atau "ERR"), memotret 3 foto JPEG VGA
       berurutan, mencatat ukuran fb->len, menyimpan ke antrean PSRAM,
       lalu mengunggah satu per satu di background task (Core 0) ke:
         POST {API_BASE_URL}/device/evidence
       tanpa memblokir pembacaan UART di loop utama.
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
#include "secrets.h"

// =====================================================
// VERSI & PENGATURAN
// =====================================================

#define FIRMWARE_VERSION        "1.0.1"

// Pin UART ke ESP32 Controller (device-communication.md bagian 6)
#define CAM_UART_RX             14   // Terima dari ESP32 D17 (TX2)
#define CAM_UART_TX             15   // Kirim ke ESP32 D16 (RX2)
#define CAM_UART_BAUD           115200

// LED bawaan AI-Thinker ESP32-CAM
#define PIN_FLASH_LED           4    // LED putih flash (aktif HIGH)
#define PIN_STATUS_LED          33   // LED merah kecil di belakang (aktif LOW)

// Ubah ke 0 jika tidak ingin lampu flash menyala singkat saat memotret
#define USE_FLASH_LED           1

// Kamera & batas kontrak API (api-contracts.md bagian 4.1 & 4.2.2)
#define PHOTOS_PER_ALARM        3
#define SHOT_INTERVAL_MS        250
#define MAX_PHOTO_BYTES         (300 * 1024)  // Maksimal 307.200 byte per foto
#define PHOTO_QUEUE_CAPACITY    9             // Cukup untuk 3 alarm (9 foto) di PSRAM

#define HEARTBEAT_INTERVAL_MS   30000UL       // Setiap 30 detik
#define WIFI_RETRY_INTERVAL_MS  5000UL
#define WHOAMI_RETRY_INTERVAL_MS 30000UL      // Jeda ulang GET /device/whoami saat gagal
#define HTTP_CONNECT_TIMEOUT_MS 10000
#define HTTP_READ_TIMEOUT_MS    20000

// Batas bawah waktu NTP yang dianggap valid oleh server (2026-01-01T00:00:00Z)
#define MIN_VALID_EPOCH         1767225600UL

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
// SERTIFIKAT ROOT CA (ISRG Root X1 - Let's Encrypt)
// Dapat ditimpa lewat #define API_ROOT_CA_PEM di secrets.h
// =====================================================

#ifndef ALLOW_INSECURE_LAB
#define ALLOW_INSECURE_LAB 0
#endif

#ifndef API_ROOT_CA_PEM
static const char DEFAULT_ROOT_CA_PEM[] PROGMEM = R"EOF(
-----BEGIN CERTIFICATE-----
MIIFazCCA1OgAwIBAgIRAIIQz7DSQONZRGPgu2OCiwAwDQYJKoZIhvcNAQELBQAwTzELMAkGA1UE
BhMCVVMxKTAnBgNVBAoTIEludGVybmV0IFNlY3VyaXR5IFJlc2VhcmNoIEdyb3VwMRUwEwYDVQQD
EwxJU1JHIFJvb3QgWDEwHhcNMTUwNjA0MTEwNDM4WhcNMzUwNjA0MTEwNDM4WjBPMQswCQYDVQQG
EwJVUzEpMCcGA1UEChMgSW50ZXJuZXQgU2VjdXJpdHkgUmVzZWFyY2ggR3JvdXAxFTATBgNVBAMT
DElTUkcgUm9vdCBYMTCCAiIwDQYJKoZIhvcNAQEBBQADggIPADCCAgoCggIBAK3oJHP0FDfzm54r
Vygch77ct984kIxuPOZXoHj3dcKi/vVqbvYATyjb3miGbESTtrFj/RQSa78f0uoxmyF+0TM8ukj1
3Xnfs7j/EvEhmkvBioZxaUpmZmyPfjxwv60pIgbz5MDmgK7iS4+3mX6UA5/TR5d8mUgjU+g4rk8K
b4Mu0UlXjIB0ttov0DiNewNwIRt18jA8+o+u3dpjq+sWT8KOEUt+zwvo/7V3LvSye0rgTBIlDHCN
Aymg4VMk7BPZ7hm/ELNKjD+Jo2FR3qyHB5T0Y3HsLuJvW5iB4YlcNHlsdu87kGJ55tukmi8mxdAQ
4Q7e2RCOFvu396j3x+UCB5iPNgiV5+I3lg02dZ77DnKxHZu8A/lJBdiB3QW0KtZB6awBdpUKD9jf
1b0SHzUvKBds0pjBqAlkd25HN7rOrFleaJ1/ctaJxQZBKT5ZPt0m9STJEadao0xAH0ahmbWnOlFu
hjuefXKnEgV4We0+UXgVCwOPjdAvBbI+e0ocS3MFEvzG6uBQE3xDk3SzynTnjh8BCNAw1FtxNrQH
usEwMFxIt4I7mKZ9YIqioymCzLq9gwQbooMDQaHWBfEbwrbwqHyGO0aoSCqI3Haadr8faqU9GY/r
OPNk3sgrDQoo//fb4hVC1CLQJ13hef4Y53CIrU7m2Ys6xt0nUW7/vGT1M0NPAgMBAAGjQjBAMA4G
A1UdDwEB/wQEAwIBBjAPBgNVHRMBAf8EBTADAQH/MB0GA1UdDgQWBBR5tFnme7bl5AFzgAiIyBpY
9umbbjANBgkqhkiG9w0BAQsFAAOCAgEAVR9YqbyyqFDQDLHYGmkgJykIrGF1XIpu+ILlaS/V9lZL
ubhzEFnTIZd+50xx+7LSYK05qAvqFyFWhfFQDlnrzuBZ6brJFe+GnY+EgPbk6ZGQ3BebYhtF8GaV
0nxvwuo77x/Py9auJ/GpsMiu/X1+mvoiBOv/2X/qkSsisRcOj/KKNFtY2PwByVS5uCbMiogziUwt
hDyC3+6WVwW6LLv3xLfHTjuCvjHIInNzktHCgKQ5ORAzI4JMPJ+GslWYHb4phowim57iaztXOoJw
TdwJx4nLCgdNbOhdjsnvzqvHu7UrTkXWStAmzOVyyghqpZXjFaH3pO3JLF+l+/+sKAIuvtd7u+Nx
e5AW0wdeRlN8NwdCjNPElpzVmbUq4JUagEiuTDkHzsxHpFKVK7q4+63SM1N95R1NbdWhscdCb+ZA
JzVcoyi3B43njTOQ5yOf+1CceWxG1bQVs5ZufpsMljq4Ui0/1lvh+wjChP4kqKOJ2qxq4RgqsahD
YVvTH9w7jXbyLeiNdd8XM2w9U/t7y0Ff/9yi0GE44Za4rF2LN9d11TPAmRGunUHBcnWEvgJBQl9n
JEiU0Zsnvgc/ubhPgXRR4Xq37Z0j4r7g1SgEEzwxA57demyPxgcYxn/eR44/KJ4EBs+lVDR3veyJ
m+kXQ99b21/+jh5Xos1AnX5iItreGCc=
-----END CERTIFICATE-----
)EOF";
#define ACTIVE_ROOT_CA_PEM DEFAULT_ROOT_CA_PEM
#else
#define ACTIVE_ROOT_CA_PEM API_ROOT_CA_PEM
#endif

// =====================================================
// STRUKTUR ANTREAN FOTO EVIDENCE
// =====================================================

struct PhotoJob {
  bool inUse;
  bool uploading;        // true selama buffer sedang dikirim; slot ini tidak boleh dibuang
  uint8_t *data;
  size_t len;
  char reason[12];       // "PINTU", "GUNCANG", atau "AKSES"
  char captureId[27];    // 26 karakter ULID + '\0'
  uint8_t sequence;      // 1..3
  char capturedAt[25];   // ISO 8601 UTC ("2026-12-02T14:00:03Z") atau kosong
  uint8_t attempts;
  unsigned long nextAttemptMs;
  unsigned long queuedAtMs;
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

static String uartLineBuffer = "";
static String usbLineBuffer = "";

// =====================================================
// UTILITAS LOG & WAKTU
// =====================================================

void logInfo(const String &msg) {
  Serial.printf("[%lu ms] [CAM-INFO] %s\n", millis(), msg.c_str());
}

void logWarn(const String &msg) {
  Serial.printf("[%lu ms] [CAM-WARN] %s\n", millis(), msg.c_str());
}

void logError(const String &msg) {
  Serial.printf("[%lu ms] [CAM-ERR ] %s\n", millis(), msg.c_str());
}

bool isClockSynced() {
  time_t nowSec = time(nullptr);
  return nowSec >= (time_t)MIN_VALID_EPOCH;
}

void formatIsoUtcNow(char *out, size_t outSize) {
  out[0] = '\0';
  time_t nowSec = time(nullptr);
  if (nowSec < (time_t)MIN_VALID_EPOCH) {
    return;
  }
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
  while (base.endsWith("/")) {
    base.remove(base.length() - 1);
  }
  return base;
}

// =====================================================
// GENERATOR ULID 26 KARAKTER (Crockford Base32)
// Tetap unik setelah reboot maupun flash ulang (TRNG ESP32 + NVS)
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

  // 10 karakter pertama: 48-bit timestamp
  out[0] = CROCKFORD_B32[(tsMs >> 45) & 0x1F];
  out[1] = CROCKFORD_B32[(tsMs >> 40) & 0x1F];
  out[2] = CROCKFORD_B32[(tsMs >> 35) & 0x1F];
  out[3] = CROCKFORD_B32[(tsMs >> 30) & 0x1F];
  out[4] = CROCKFORD_B32[(tsMs >> 25) & 0x1F];
  out[5] = CROCKFORD_B32[(tsMs >> 20) & 0x1F];
  out[6] = CROCKFORD_B32[(tsMs >> 15) & 0x1F];
  out[7] = CROCKFORD_B32[(tsMs >> 10) & 0x1F];
  out[8] = CROCKFORD_B32[(tsMs >> 5) & 0x1F];
  out[9] = CROCKFORD_B32[tsMs & 0x1F];

  // 16 karakter berikutnya: 80-bit hardware TRNG ESP32
  uint8_t rnd[10];
  for (int i = 0; i < 10; i += 4) {
    uint32_t r = esp_random();
    rnd[i] = (r >> 24) & 0xFF;
    rnd[i + 1] = (r >> 16) & 0xFF;
    if (i + 2 < 10) rnd[i + 2] = (r >> 8) & 0xFF;
    if (i + 3 < 10) rnd[i + 3] = r & 0xFF;
  }

  // Encode 10 byte (80 bit) -> 16 karakter Base32 (masing-masing 5 bit)
  uint64_t hi = ((uint64_t)rnd[0] << 32) |
                ((uint64_t)rnd[1] << 24) |
                ((uint64_t)rnd[2] << 16) |
                ((uint64_t)rnd[3] << 8) |
                (uint64_t)rnd[4];
  uint64_t lo = ((uint64_t)rnd[5] << 32) |
                ((uint64_t)rnd[6] << 24) |
                ((uint64_t)rnd[7] << 16) |
                ((uint64_t)rnd[8] << 8) |
                (uint64_t)rnd[9];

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

  // Sesuai device-communication.md bagian 6: VGA (640x480), JPEG quality 12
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
    Serial.printf("[%lu ms] [CAM-ERR ] esp_camera_init gagal: 0x%x\n", millis(), err);
    return false;
  }

  sensor_t *s = esp_camera_sensor_get();
  if (s != nullptr) {
    s->set_framesize(s, FRAMESIZE_VGA);
    s->set_quality(s, 12);
  }

  return true;
}

// =====================================================
// MANAJEMEN ANTREAN FOTO (PSRAM / HEAP)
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

bool enqueuePhoto(
  const uint8_t *bytes,
  size_t len,
  const char *reason,
  const char *captureId,
  uint8_t sequence,
  const char *capturedAt
) {
  uint8_t *copy = nullptr;
  if (psramFound()) {
    copy = (uint8_t *)ps_malloc(len);
  }
  if (copy == nullptr) {
    copy = (uint8_t *)malloc(len);
  }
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
    if (!photoQueue[i].inUse) {
      slot = i;
      break;
    }
  }

  // Jika antrean penuh karena offline lama, ganti foto tertua agar alarm baru tetap tersimpan.
  // Slot yang sedang diupload di Core 0 dilewati: buffer-nya masih dibaca oleh http.POST().
  if (slot < 0) {
    int oldest = -1;
    for (int i = 0; i < PHOTO_QUEUE_CAPACITY; i++) {
      if (photoQueue[i].uploading) continue;
      if (oldest < 0 || (long)(photoQueue[i].queuedAtMs - photoQueue[oldest].queuedAtMs) < 0) {
        oldest = i;
      }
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
  job.uploading = false;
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

  Serial.printf(
    "[%lu ms] [CAMERA] Memulai burst %d foto | Alasan: %s | Capture-Id: %s\n",
    millis(),
    PHOTOS_PER_ALARM,
    reason,
    captureId
  );

  // Buang 1 frame lama di buffer sensor agar foto pertama benar-benar baru
  camera_fb_t *stale = esp_camera_fb_get();
  if (stale != nullptr) {
    esp_camera_fb_return(stale);
  }

#if USE_FLASH_LED
  digitalWrite(PIN_FLASH_LED, HIGH);
  delay(60);
#endif

  int capturedCount = 0;

  for (uint8_t seq = 1; seq <= PHOTOS_PER_ALARM; seq++) {
    if (seq > 1) {
      delay(SHOT_INTERVAL_MS);
    }

    camera_fb_t *fb = esp_camera_fb_get();
    if (fb == nullptr) {
      Serial.printf("[%lu ms] [CAM-ERR ] Gagal mengambil frame #%u\n", millis(), seq);
      continue;
    }

    char capturedIso[25];
    formatIsoUtcNow(capturedIso, sizeof(capturedIso));

    // Catat fb->len untuk verifikasi batas 300 KB
    Serial.printf(
      "[%lu ms] [CAMERA] Foto #%u/%u | fb->len = %u bytes (%.1f KB) | %ux%u\n",
      millis(),
      seq,
      PHOTOS_PER_ALARM,
      (unsigned)fb->len,
      fb->len / 1024.0f,
      (unsigned)fb->width,
      (unsigned)fb->height
    );

    bool validJpeg = fb->len >= 4 &&
                     fb->len <= MAX_PHOTO_BYTES &&
                     fb->buf[0] == 0xFF &&
                     fb->buf[1] == 0xD8 &&
                     fb->buf[fb->len - 2] == 0xFF &&
                     fb->buf[fb->len - 1] == 0xD9;

    if (!validJpeg) {
      Serial.printf(
        "[%lu ms] [CAM-ERR ] Frame #%u dilewati (bukan JPEG utuh atau > 300 KB: %u bytes)\n",
        millis(),
        seq,
        (unsigned)fb->len
      );
      esp_camera_fb_return(fb);
      continue;
    }

    if (enqueuePhoto(fb->buf, fb->len, reason, captureId, seq, capturedIso)) {
      capturedCount++;
    }

    esp_camera_fb_return(fb);
  }

#if USE_FLASH_LED
  digitalWrite(PIN_FLASH_LED, LOW);
#endif

  return capturedCount > 0;
}

// =====================================================
// PARSER PERINTAH UART & USB SERIAL MONITOR
// =====================================================

void handleCommand(String line, Stream &replyStream, bool fromUart) {
  line.trim();
  if (line.length() == 0) {
    return;
  }

  Serial.printf(
    "[%lu ms] [%s] Perintah masuk: %s\n",
    millis(),
    fromUart ? "UART" : "USB",
    line.c_str()
  );

  if (line == "CAPTURE:PINTU" || line == "CAPTURE:GUNCANG" || line == "CAPTURE:AKSES") {
    String reason = line.substring(8);
    bool ok = captureAlarmBurst(reason.c_str());
    replyStream.println(ok ? "OK" : "ERR");
    return;
  }

  // Fallback kompatibilitas jika esp32.ino lama mengirim "CAPTURE" tanpa alasan
  if (line == "CAPTURE") {
    logWarn("Menerima 'CAPTURE' tanpa alasan; memakai fallback 'PINTU' (perbarui ke CAPTURE:PINTU/GUNCANG/AKSES)");
    bool ok = captureAlarmBurst("PINTU");
    replyStream.println(ok ? "OK" : "ERR");
    return;
  }

  if (!fromUart) {
    if (line.equalsIgnoreCase("WHOAMI")) {
      triggerWhoamiNow = true;
      Serial.println("[USB] Menjadwalkan pengecekan GET /device/whoami...");
      return;
    }
    if (line.equalsIgnoreCase("HEARTBEAT")) {
      triggerHeartbeatNow = true;
      Serial.println("[USB] Menjadwalkan pengiriman POST /device/heartbeat...");
      return;
    }
    if (line.equalsIgnoreCase("STATUS")) {
      Serial.println("========== STATUS ESP32-CAM ==========");
      Serial.printf("Firmware   : %s\n", FIRMWARE_VERSION);
      Serial.printf("Kamera     : %s (PSRAM: %s)\n", cameraReady ? "SIAP" : "ERROR", psramFound() ? "ADA" : "TIDAK ADA");
      Serial.printf("Wi-Fi      : %s (RSSI: %d dBm)\n",
        WiFi.status() == WL_CONNECTED ? WiFi.localIP().toString().c_str() : "TERPUTUS",
        WiFi.status() == WL_CONNECTED ? WiFi.RSSI() : 0
      );
      Serial.printf("NTP Sync   : %s\n", isClockSynced() ? "OK" : "BELUM");
      Serial.printf("Antrean    : %d/%d foto menunggu upload\n", countQueuedPhotos(), PHOTO_QUEUE_CAPACITY);
      Serial.printf("Free Heap  : %u bytes | Free PSRAM: %u bytes\n", ESP.getFreeHeap(), ESP.getFreePsram());
      Serial.println("======================================");
      return;
    }
  }

  if (fromUart) {
    replyStream.println("ERR");
  } else {
    logWarn("Perintah tidak dikenal. Gunakan CAPTURE:PINTU | CAPTURE:GUNCANG | CAPTURE:AKSES | WHOAMI | HEARTBEAT | STATUS");
  }
}

void pollStreamLines(Stream &stream, String &buffer, bool fromUart) {
  while (stream.available() > 0) {
    char c = (char)stream.read();
    if (c == '\r') {
      continue;
    }
    if (c == '\n') {
      String completed = buffer;
      buffer = "";
      handleCommand(completed, stream, fromUart);
    } else if (buffer.length() < 64) {
      buffer += c;
    } else {
      // Baris terlalu panjang, buang agar tidak merusak memori
      buffer = "";
    }
  }
}

// =====================================================
// KLIEN HTTP / HTTPS KE API JAGABOX
// =====================================================

bool beginApiRequest(
  HTTPClient &http,
  WiFiClient &plainClient,
  WiFiClientSecure &secureClient,
  const String &path
) {
  String base = normalizedApiBase();
  String url = base + path;

  if (url.startsWith("https://")) {
#if ALLOW_INSECURE_LAB
    secureClient.setInsecure();
#else
    secureClient.setCACert(ACTIVE_ROOT_CA_PEM);
#endif
    secureClient.setTimeout(HTTP_READ_TIMEOUT_MS / 1000);
    if (!http.begin(secureClient, url)) {
      return false;
    }
  } else if (url.startsWith("http://")) {
#if ALLOW_INSECURE_LAB
    if (!http.begin(plainClient, url)) {
      return false;
    }
#else
    logError("HTTP polos ditolak (ALLOW_INSECURE_LAB = 0). Gunakan https:// atau set ALLOW_INSECURE_LAB 1 untuk uji lokal.");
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

  if (!beginApiRequest(http, plainClient, secureClient, "/device/whoami")) {
    return;
  }

  int status = http.GET();
  String body = status > 0 ? http.getString() : "";
  http.end();

  if (status == 200) {
    whoamiChecked = true;
    logInfo("Identitas perangkat terverifikasi (/device/whoami): " + body);
  } else if (status == 401) {
    logError("Device Key ditolak (401). Pastikan DEVICE_TOKEN di secrets.h sesuai key aktif ESP32-CAM.");
  } else {
    Serial.printf("[%lu ms] [CAM-WARN] GET /device/whoami gagal (status: %d)\n", millis(), status);
  }
}

void sendHeartbeat() {
  HTTPClient http;
  WiFiClient plainClient;
  WiFiClientSecure secureClient;

  if (!beginApiRequest(http, plainClient, secureClient, "/device/heartbeat")) {
    return;
  }

  http.addHeader("Content-Type", "application/json");

  int rssi = WiFi.RSSI();
  if (rssi > 0) rssi = 0;
  if (rssi < -127) rssi = -127;
  unsigned long uptimeSec = millis() / 1000UL;

  char payload[128];
  snprintf(
    payload,
    sizeof(payload),
    "{\"firmware_version\":\"%s\",\"rssi_dbm\":%d,\"uptime_s\":%lu}",
    FIRMWARE_VERSION,
    rssi,
    uptimeSec
  );

  int status = http.POST((uint8_t *)payload, strlen(payload));
  http.end();

  if (status == 200) {
    digitalWrite(PIN_STATUS_LED, LOW); // Nyala singkat tanda heartbeat sukses
    delay(30);
    digitalWrite(PIN_STATUS_LED, HIGH);
    Serial.printf("[%lu ms] [HEARTBEAT] OK (200) | RSSI: %d dBm | Uptime: %lu s\n", millis(), rssi, uptimeSec);
  } else if (status == 401) {
    logError("Heartbeat ditolak (401): cek DEVICE_TOKEN di secrets.h");
  } else {
    Serial.printf("[%lu ms] [CAM-WARN] Heartbeat gagal (HTTP %d)\n", millis(), status);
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
      if (
        selectedSlot < 0 ||
        (long)(photoQueue[i].queuedAtMs - photoQueue[selectedSlot].queuedAtMs) < 0
      ) {
        selectedSlot = i;
      }
    }
    if (selectedSlot >= 0) {
      // Kunci slot selama upload agar enqueuePhoto() di Core 1 tidak mem-free buffer ini
      photoQueue[selectedSlot].uploading = true;
      snapshot = photoQueue[selectedSlot];
    }
    xSemaphoreGive(queueMutex);
  }

  if (selectedSlot < 0) {
    return;
  }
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
  if (snapshot.capturedAt[0] != '\0') {
    http.addHeader("X-Captured-At", snapshot.capturedAt);
  }

  int status = http.POST(snapshot.data, snapshot.len);
  int retryAfterSec = http.header("Retry-After").toInt();
  http.end();

  // Ditunggu sampai mutex didapat: hasil upload dan flag uploading tidak boleh hilang
  xSemaphoreTake(queueMutex, portMAX_DELAY);

  // Pengaman tambahan: slot yang sedang diupload tidak pernah dibuang, jadi seharusnya selalu sama
  bool sameJob = photoQueue[selectedSlot].inUse &&
                 strcmp(photoQueue[selectedSlot].captureId, snapshot.captureId) == 0 &&
                 photoQueue[selectedSlot].sequence == snapshot.sequence;

  if (!sameJob) {
    photoQueue[selectedSlot].uploading = false;
    xSemaphoreGive(queueMutex);
    return;
  }

  // Aturan retry resmi (api-contracts.md bagian 4.2.2)
  if (status >= 200 && status < 300) {
    Serial.printf(
      "[%lu ms] [UPLOAD] Sukses (%d) | %s | Capture-Id: %s | Foto #%u (%u bytes)\n",
      millis(),
      status,
      snapshot.reason,
      snapshot.captureId,
      snapshot.sequence,
      (unsigned)snapshot.len
    );
    freePhotoSlot(selectedSlot);
  } else if (status == 400 || status == 413 || status == 415 || status == 422) {
    Serial.printf(
      "[%lu ms] [CAM-ERR ] Foto ditolak permanen (HTTP %d), dihapus dari antrean | Capture-Id: %s #%u\n",
      millis(),
      status,
      snapshot.captureId,
      snapshot.sequence
    );
    freePhotoSlot(selectedSlot);
  } else if (status == 403) {
    logError("Upload ditolak 403 Forbidden: token milik ESP32 Controller, bukan ESP32-CAM! Flash ulang dengan key ESP32-CAM.");
    freePhotoSlot(selectedSlot);
  } else {
    // 401, 429, 5xx (termasuk 503 storage_unavailable), atau error jaringan (< 0): simpan & ulangi
    photoQueue[selectedSlot].uploading = false;
    photoQueue[selectedSlot].attempts++;
    unsigned long waitMs = backoffDelayMs(photoQueue[selectedSlot].attempts, retryAfterSec);
    photoQueue[selectedSlot].nextAttemptMs = millis() + waitMs;
    Serial.printf(
      "[%lu ms] [CAM-WARN] Upload tertunda (HTTP %d), percobaan ke-%u, ulang dalam %lu dtk | %s #%u\n",
      millis(),
      status,
      photoQueue[selectedSlot].attempts,
      waitMs / 1000UL,
      snapshot.captureId,
      snapshot.sequence
    );
  }

  xSemaphoreGive(queueMutex);
}

// =====================================================
// TASK JARINGAN DI CORE 0 (NON-BLOCKING TERHADAP UART)
// =====================================================

void networkWorkerTask(void *param) {
  (void)param;
  unsigned long lastWifiAttemptMs = 0;
  unsigned long lastHeartbeatMs = millis() - HEARTBEAT_INTERVAL_MS;
  unsigned long lastWhoamiMs = 0;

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
      configTime(0, 0, "pool.ntp.org", "time.nist.gov");
      logInfo("Wi-Fi terhubung (" + WiFi.localIP().toString() + "), menyinkronkan NTP...");
    }

    // Ulang whoami paling cepat tiap WHOAMI_RETRY_INTERVAL_MS saat gagal. Tanpa jeda, token salah
    // menghabiskan batas 30 gagal-auth/IP/15 menit di server dan IP ikut terblokir (429).
    if (triggerWhoamiNow ||
        (!whoamiChecked && (lastWhoamiMs == 0 || millis() - lastWhoamiMs >= WHOAMI_RETRY_INTERVAL_MS))) {
      triggerWhoamiNow = false;
      lastWhoamiMs = millis();
      sendWhoamiCheck();
    }

    unsigned long nowMs = millis();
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
  Serial.begin(115200);
  Serial1.begin(CAM_UART_BAUD, SERIAL_8N1, CAM_UART_RX, CAM_UART_TX);

  pinMode(PIN_FLASH_LED, OUTPUT);
  digitalWrite(PIN_FLASH_LED, LOW);

  pinMode(PIN_STATUS_LED, OUTPUT);
  digitalWrite(PIN_STATUS_LED, HIGH); // Aktif LOW -> matikan saat awal

  delay(400);

  Serial.println();
  Serial.println("==========================================");
  Serial.println("     SMARTSAFE ESP32-CAM - STARTUP");
  Serial.println("==========================================");
  Serial.printf("[SYSTEM] Firmware : %s\n", FIRMWARE_VERSION);
  Serial.printf("[SYSTEM] Chip     : %s | PSRAM: %s (%u bytes)\n",
    ESP.getChipModel(),
    psramFound() ? "OK" : "TIDAK TERDETEKSI",
    ESP.getFreePsram()
  );

  // Simpan penghitung boot di NVS untuk menjaga keunikan ULID sebelum NTP sinkron
  prefs.begin("jagabox-cam", false);
  bootCounter = prefs.getUInt("boots", 0) + 1;
  prefs.putUInt("boots", bootCounter);
  prefs.end();

  queueMutex = xSemaphoreCreateMutex();
  memset(photoQueue, 0, sizeof(photoQueue));

  cameraReady = initCamera();
  if (cameraReady) {
    logInfo("Kamera OV2640 siap (VGA 640x480, JPEG quality 12)");
  } else {
    logError("Kamera gagal diinisialisasi! Periksa pita fleksibel OV2640 dan catu daya 5V.");
  }

  Serial.printf("[UART] Siap di RX=GPIO%d, TX=GPIO%d (%d baud)\n", CAM_UART_RX, CAM_UART_TX, CAM_UART_BAUD);

  if (isPlaceholderConfig()) {
    logWarn("secrets.h masih berisi nilai contoh! Isi WIFI_SSID, WIFI_PASS, API_BASE_URL, dan DEVICE_TOKEN.");
  } else {
    WiFi.mode(WIFI_STA);
    WiFi.setSleep(false); // Jaga stabilitas kamera & latensi upload
    WiFi.begin(WIFI_SSID, WIFI_PASS);
  }

  // Jalankan komunikasi HTTPS di Core 0 agar pembacaan UART di loop() tidak pernah terblokir
  xTaskCreatePinnedToCore(
    networkWorkerTask,
    "cam_net_worker",
    12288,
    nullptr,
    1,
    nullptr,
    0
  );
}

void loop() {
  // Baca perintah dari ESP32 Controller melalui UART1 (GPIO14/GPIO15)
  pollStreamLines(Serial1, uartLineBuffer, true);

  // Baca perintah uji dari Serial Monitor USB (GPIO3/GPIO1)
  pollStreamLines(Serial, usbLineBuffer, false);

  delay(5);
}
