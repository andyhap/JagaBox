/*
  SmartSafe - Brankas Pintar (RFID + 4 BUTTON PIN)
  Board : ESP32 DevKit V1
  Firmware 1.3.0
  ================================================

  PIN:
  I2C:
    SDA = D21
    SCL = D22
    SHT31   = 0x44
    MPU6050 = 0x68

  SPI:
    SCK  = D18
    MISO = D19
    MOSI = D23

  RFID RC522:
    SS  = D5
    RST = D27

  TFT GC9A01:
    CS  = D32
    DC  = D33
    RST = D14
    Rotasi layar: TFT_ROTASI (1 = 90 derajat searah jarum jam)

  Reed Switch = D4
  Buzzer      = D25
  LED Hijau   = D13
  LED Putih   = D2
  LED Merah   = D12  (BARU, lihat PAKAI_LED_MERAH)
    Rangkai: D12 -> resistor 220 ohm -> kaki panjang LED, kaki pendek -> GND.
    JANGAN rangkai LED ke 3V3 (aktif LOW): D12 itu pin strapping. Kalau
    D12 tertarik HIGH saat boot, ESP32 gagal boot.

  Solenoid lock 12V (fail-secure) via modul MOSFET:
    TRIG/SIG modul = D26
    GND kontrol    = GND ESP32 (WAJIB disatukan)
    IN+ / IN-      = 12V
    OUT+ / OUT-    = solenoid (+ dioda flyback jika modul belum punya)
    D26 HIGH = solenoid aktif = TERBUKA
    D26 LOW  = solenoid mati  = TERKUNCI

  BUTTON (aktif LOW, pull-up 10k EKSTERNAL ke 3V3, kaki lain ke GND):
    Button 1 (digit 1) = D34
    Button 2 (digit 2) = D35
    Button 3 (digit 3) = VP (GPIO36)
    Button 4 (digit 4) = VN (GPIO39)
    GPIO34-39 input-only, TIDAK punya pull-up internal.
    Tombol taktil 4 kaki: pakai dua kaki DIAGONAL.

  AKSES (pilih lewat MODE_AKSES):
    MODE_AKSES_ATAU (default):
      - TERKUNCI : kartu valid ATAU PIN benar = buka kunci
    MODE_AKSES_RFID_LALU_PIN (dua faktor):
      - TERKUNCI : tap kartu valid, lalu PIN dalam RFID_PIN_WINDOW ms
    Keduanya:
      - ALARM    : hanya kartu valid yang mematikan alarm (PIN diabaikan)
      - TERBUKA  : tap kartu valid ATAU tekan tombol mana saja = kunci
                   manual (hanya jika pintu tertutup dan sudah lewat
                   RFID_RELOCK_GUARD ms sejak dibuka)
      - Kunci otomatis: pintu ditutup setelah sempat dibuka,
                   atau SOLENOID_PULSE_MS habis tanpa pintu dibuka
      - Kartu salah dan PIN salah memakai satu penghitung; 3x = ALARM
      - Kartu tak dikenal / PIN salah: layar "DITOLAK", buzzer 1x,
        LED merah kedip cepat 3x (tidak memblokir loop)
      - Input PIN direset bila diam PIN_TIMEOUT ms

  PIN DARI WEB (GET /device/config):
    - Heartbeat membawa config_version. Jika beda dengan versi yang
      terpasang, firmware mengambil /device/config.
    - Server mengirim salt + hash SHA-256(salt || PIN), bukan PIN asli.
      Disimpan di flash (NVS), jadi tetap berlaku walau offline/reboot.
    - pin_mode "firmware_default" = kembali ke SAFE_PIN di secrets.h.
    - Versi yang terpasang dilaporkan di heartbeat (applied_config_version).
    - Panjang PIN dari web dianggap PIN_PANJANG_WEB digit (hash tidak
      menyimpan panjang). Web harus memaksa panjang yang sama.

  INDIKATOR:
    - Standby (TERKUNCI, tidak ada input): LED merah kedip 1x tiap 10 dtk
    - Suhu/lembap lewat ambang: kapsul di layar kuning + buzzer 2x pendek

  SOLENOID:
    Hanya dialiri listrik sebentar (SOLENOID_PULSE_MS) supaya coil
    tidak panas. Solenoid dimatikan begitu pintu terbuka, atau saat
    waktu pulsa habis, mana yang lebih dulu.

  ESP32-CAM UART2:
    ESP32 RX2 = D16
    ESP32 TX2 = D17

  SERIAL MONITOR:
    Baud rate = 115200

  LIBRARY:
    - MFRC522
    - Adafruit SHT31 Library
    - GFX Library for Arduino (Arduino_GFX) 1.5+ (diuji 1.7.0)
    File di folder sketch yang sama: smartsafe_ui.h, smartsafe_fonts.h, secrets.h

  FLASH:
    Program ~93% dari partisi default 1.2 MB. Jika upload gagal karena
    ukuran, pilih Tools > Partition Scheme > "Minimal SPIFFS (1.9MB APP...)".
*/

#include <Wire.h>
#include <SPI.h>
#include <MFRC522.h>
#include <Arduino_GFX_Library.h>
#include "Adafruit_SHT31.h"
#include <math.h>
#include <WiFi.h>
#include <WiFiClient.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <time.h>
#include <sys/time.h>
#include "mbedtls/sha256.h"
#include "secrets.h"   // RFID_VALID_UIDS, WIFI_SSID, WIFI_PASS, API_BASE_URL, DEVICE_TOKEN
#include "smartsafe_ui.h"

// =====================================================
// PIN
// =====================================================

#define PIN_SDA       21
#define PIN_SCL       22

#define PIN_SCK       18
#define PIN_MISO      19
#define PIN_MOSI      23

#define RFID_SS       5
#define RFID_RST      27

#define TFT_CS        32
#define TFT_DC        33
#define TFT_RST       14

#define PIN_REED      4
#define PIN_BUZZER    25
#define PIN_LED_HIJAU 13
#define PIN_LED_PUTIH 2
#define PIN_LED_MERAH 12
#define PIN_SOLENOID  26

#define CAM_RX        16
#define CAM_TX        17

#define PIN_BTN1      34
#define PIN_BTN2      35
#define PIN_BTN3      36   // VP
#define PIN_BTN4      39   // VN

// =====================================================
// PENGATURAN
// =====================================================

// 1 = LED merah terpasang di D12. 0 = belum ada LED merah, semua kedip
// "merah" dialihkan ke LED putih (D2).
#ifndef PAKAI_LED_MERAH
#define PAKAI_LED_MERAH 1
#endif

#if PAKAI_LED_MERAH
#define PIN_LED_STATUS PIN_LED_MERAH
#else
#define PIN_LED_STATUS PIN_LED_PUTIH
#endif

// Rotasi TFT: 0 = asli, 1 = 90 searah jarum jam, 2 = 180, 3 = 270.
// Kalau ternyata berputar ke arah yang salah, ganti 1 <-> 3.
#define TFT_ROTASI         1

#define SENSOR_MS          2000
#define LOG_INTERVAL       1000
#define UI_INTERVAL_MS     50
#define SHAKE_LIMIT        0.60   // g; dulu 0.35. Naikkan lagi jika masih terlalu sensitif
#define SHAKE_KONFIRMASI   3      // harus lewat batas sekian pembacaan BERUNTUN
#define MAX_SALAH          3

// Kartu valid saat TERBUKA = kunci manual, tapi hanya setelah
// jeda ini, supaya tap ganda tidak sengaja langsung mengunci.
#define RFID_RELOCK_GUARD  2000

// Polaritas modul reed (pin D0). Magnet dekat = pintu TUTUP.
#define REED_TUTUP_LEVEL   LOW

// Solenoid
#define SOLENOID_AKTIF     HIGH   // level D26 yang membuka kunci
#define SOLENOID_MATI      LOW
// Lama solenoid dialiri saat buka kunci. Pintu harus dibuka
// dalam waktu ini; kalau tidak, brankas terkunci lagi.
// Jangan dibesarkan tanpa cek datasheet solenoid (risiko coil panas).
#define SOLENOID_PULSE_MS  5000
// Tunggu getaran solenoid reda sebelum kalibrasi MPU.
#define SOLENOID_SETTLE    300

// Umpan balik akses ditolak
#define DITOLAK_TAMPIL_MS  1500   // lama layar "DITOLAK"
#define DITOLAK_BEEP_MS    150    // buzzer 1x
#define DITOLAK_KEDIP_MS   70     // LED merah 3x, nyala/mati masing-masing
#define INFO_TAMPIL_MS     2000   // layar "PIN DIPERBARUI"

// LED standby: kedip 1x tiap STANDBY_KEDIP_INTERVAL saat TERKUNCI & diam
#define STANDBY_KEDIP_INTERVAL 10000
#define STANDBY_KEDIP_MS       60

// Ambang suhu & kelembapan (SHT31). Status "lewat" baru aktif setelah
// AMBANG_KONFIRMASI pembacaan beruntun (tiap SENSOR_MS), dan baru pulih
// setelah kembali melewati batas dikurangi histeresis.
// Nilai di bawah ini titik awal, sesuaikan dengan isi dan lokasi brankas.
#define SUHU_MAKS          40.0   // C
#define SUHU_MIN           10.0   // C
#define SUHU_HISTERESIS    1.0
#define LEMBAP_MAKS        70.0   // %RH, di atas ini risiko jamur pada kertas
#define LEMBAP_MIN         20.0   // %RH
#define LEMBAP_HISTERESIS  3.0
#define AMBANG_KONFIRMASI  3

// Jaringan (JB-008)
#define FIRMWARE_VERSION        "1.3.0"
#define HEARTBEAT_INTERVAL_MS   30000UL
#define TELEMETRY_INTERVAL_MS   60000UL
#define WHOAMI_RETRY_MS         30000UL
#define CONFIG_RETRY_MS         30000UL
#define CONFIG_RETRY_LAMA_MS    300000UL
#define WIFI_RETRY_INTERVAL_MS  5000UL
#define HTTP_CONNECT_TIMEOUT_MS 10000
#define HTTP_READ_TIMEOUT_MS    20000
#define EVENT_BUFFER_MAX        50
#define MIN_VALID_EPOCH         1767225600UL   // 2026-01-01T00:00:00Z

#ifndef ALLOW_INSECURE_LAB
#define ALLOW_INSECURE_LAB 0
#endif

// Button / PIN
#define BTN_TEKAN_LEVEL    LOW    // pull-up eksternal: ditekan = LOW
#define BTN_DEBOUNCE_MS    30
// Panjang PIN lokal otomatis mengikuti SAFE_PIN (contoh "123412" = 6 digit).
#define PIN_TIMEOUT        5000   // input PIN direset jika diam selama ini
// Panjang PIN yang diset dari web (hash tidak menyimpan panjang).
#define PIN_PANJANG_WEB    6

#define MODE_AKSES_ATAU           0   // kartu ATAU PIN
#define MODE_AKSES_RFID_LALU_PIN  1   // kartu DULU, lalu PIN
#ifndef MODE_AKSES
#define MODE_AKSES  MODE_AKSES_ATAU
#endif
#define RFID_PIN_WINDOW    10000  // mode dua faktor: batas waktu isi PIN

// PIN sebaiknya diisi di secrets.h:  #define SAFE_PIN "123412"
// Digit hanya 1-4 (sesuai nomor tombol), panjang 4-8 digit.
#if !defined(SAFE_PIN) && defined(DEFAULT_PIN)
#define SAFE_PIN DEFAULT_PIN
#endif

#ifndef SAFE_PIN
#define SAFE_PIN "1324"
#define SAFE_PIN_DEFAULT 1
#endif

// UID kartu diatur di secrets.h.
// Format harus sama dengan log UID di Serial Monitor.

String UID_VALID[] = { RFID_VALID_UIDS };

const int JUMLAH_UID =
  sizeof(UID_VALID) / sizeof(UID_VALID[0]);

// =====================================================
// OBJEK
// =====================================================

Adafruit_SHT31 sht31 = Adafruit_SHT31();

MFRC522 rfid(RFID_SS, RFID_RST);

// MISO diisi D19 supaya saat gfx->begin() membuka bus SPI,
// jalur MISO untuk RFID ikut terpasang.
Arduino_DataBus *bus = new Arduino_HWSPI(
  TFT_DC,
  TFT_CS,
  PIN_SCK,
  PIN_MOSI,
  PIN_MISO
);

Arduino_GFX *gfx = new Arduino_GC9A01(
  bus,
  TFT_RST,
  TFT_ROTASI,
  true
);

// =====================================================
// STATE BRANKAS
// =====================================================

enum State {
  TERKUNCI,
  TERBUKA,
  ALARM
};

State state = TERKUNCI;

// =====================================================
// STATUS SENSOR
// =====================================================

bool shtOk = false;
bool mpuOk = false;

float suhu = NAN;
float lembap = NAN;

float baseAx = 0;
float baseAy = 0;
float baseAz = 1;

// Status ambang lingkungan
bool suhuTinggi = false;
bool suhuRendah = false;
bool lembapTinggi = false;
bool lembapRendah = false;
uint8_t hitSuhuTinggi = 0, hitSuhuRendah = 0;
uint8_t hitLembapTinggi = 0, hitLembapRendah = 0;

// =====================================================
// STATUS AKTUATOR
// =====================================================

bool solenoidAktif = false;
unsigned long tSolenoid = 0;
bool blinkOn = false;
bool pintuPernahDibuka = false;

int percobaanSalah = 0;
String alasanAlarm = "";

// Pola kedip/bunyi tanpa delay()
struct Pola {
  uint8_t pin;
  uint8_t sisa;          // jumlah nyala yang belum selesai
  uint16_t nyalaMs;
  uint16_t matiMs;
  bool nyala;
  unsigned long t;
};

Pola polaLedStatus = { PIN_LED_STATUS, 0, 0, 0, false, 0 };
Pola polaBuzzer    = { PIN_BUZZER, 0, 0, 0, false, 0 };

unsigned long tStandbyKedip = 0;

// Layar sementara (DITOLAK / INFO)
enum JenisOverlay : uint8_t { OVERLAY_TIDAK, OVERLAY_DITOLAK, OVERLAY_INFO };
JenisOverlay overlayJenis = OVERLAY_TIDAK;
unsigned long tOverlaySampai = 0;
char overlaySub[40] = "";
char overlayBaris3[32] = "";

// =====================================================
// STATUS BUTTON / PIN
// =====================================================

const uint8_t BTN_PINS[4] = { PIN_BTN1, PIN_BTN2, PIN_BTN3, PIN_BTN4 };

bool btnStabil[4]  = { false, false, false, false };  // true = ditekan
bool btnMentah[4]  = { false, false, false, false };
unsigned long btnTUbah[4] = { 0, 0, 0, 0 };
bool btnNonaktif[4] = { false, false, false, false };

String pinInput = "";
unsigned long tPinInput = 0;

// String(SAFE_PIN) supaya aman baik ditulis "123123" (pakai kutip)
// maupun 123123 (tanpa kutip).
const String PIN_BENAR = String(SAFE_PIN);
int PIN_PANJANG_LOKAL = 0;
bool pinLokalValid = true;

bool rfidMenungguPin = false;     // hanya dipakai di mode dua faktor
unsigned long tRfidOk = 0;

// PIN dari web (salt + hash), dibagi antara loop() dan task jaringan.
struct PinWeb {
  bool ada;
  uint8_t salt[16];
  uint8_t hash[32];
  uint32_t versi;   // applied_config_version
};

static PinWeb pinWeb = { false, {0}, {0}, 0 };
static SemaphoreHandle_t pinMutex = nullptr;
static Preferences prefsPin;
static volatile bool pinWebBaruDiterapkan = false;

// =====================================================
// TIMER
// =====================================================

unsigned long tSensor = 0;
unsigned long tUnlock = 0;
unsigned long tBlink = 0;
unsigned long tLog = 0;
unsigned long tUi = 0;

// =====================================================
// STATUS UNTUK LOG
// =====================================================

int lastDoorState = -1;
int lastStateLogged = -1;

// =====================================================
// UTILITAS REED
// =====================================================
// Catatan: JANGAN taruh fungsi apa pun di atas "enum State".
// Arduino IDE menaruh prototype fungsi sebelum fungsi pertama,
// sehingga fungsi yang memakai tipe State akan error.

bool bacaPintuTertutup() {
  return digitalRead(PIN_REED) == REED_TUTUP_LEVEL;
}

// =====================================================
// UTILITAS LOGGING
// =====================================================

void logInfo(const String &pesan) {
  Serial.printf("[%lu ms] [INFO] ", millis());
  Serial.println(pesan);
}

void logWarning(const String &pesan) {
  Serial.printf("[%lu ms] [WARN] ", millis());
  Serial.println(pesan);
}

void logError(const String &pesan) {
  Serial.printf("[%lu ms] [ERROR] ", millis());
  Serial.println(pesan);
}

const char* namaState(State s) {
  switch (s) {
    case TERKUNCI: return "TERKUNCI";
    case TERBUKA:  return "TERBUKA";
    case ALARM:    return "ALARM";
    default:       return "UNKNOWN";
  }
}

void logPerubahanState() {
  if (lastStateLogged == (int)state) {
    return;
  }

  lastStateLogged = (int)state;

  Serial.printf(
    "[%lu ms] [STATE] Brankas: %s\n",
    millis(),
    namaState(state)
  );
}

// =====================================================
// UTILITAS BUZZER (blocking, untuk bunyi pendek biasa)
// =====================================================

void beep(int jumlah, int durasiMs) {
  Serial.printf(
    "[%lu ms] [BUZZER] Bunyi %d kali, durasi %d ms\n",
    millis(),
    jumlah,
    durasiMs
  );

  for (int i = 0; i < jumlah; i++) {
    digitalWrite(PIN_BUZZER, HIGH);
    delay(durasiMs);

    digitalWrite(PIN_BUZZER, LOW);
    delay(durasiMs);
  }
}

// =====================================================
// POLA LED / BUZZER TANPA delay()
// =====================================================

void polaMulai(Pola &p, uint8_t jumlah, uint16_t nyalaMs, uint16_t matiMs) {
  p.sisa = jumlah;
  p.nyalaMs = nyalaMs;
  p.matiMs = matiMs;
  p.nyala = true;
  p.t = millis();
  digitalWrite(p.pin, HIGH);
}

void polaStop(Pola &p) {
  if (p.sisa > 0 || p.nyala) {
    digitalWrite(p.pin, LOW);
  }
  p.sisa = 0;
  p.nyala = false;
}

void polaUpdate(Pola &p) {
  if (p.sisa == 0) return;
  unsigned long now = millis();

  if (p.nyala) {
    if (now - p.t >= p.nyalaMs) {
      digitalWrite(p.pin, LOW);
      p.nyala = false;
      p.t = now;
      p.sisa--;
    }
  } else if (now - p.t >= p.matiMs) {
    digitalWrite(p.pin, HIGH);
    p.nyala = true;
    p.t = now;
  }
}

// =====================================================
// UTILITAS SOLENOID
// =====================================================

void solenoidOn() {
  digitalWrite(PIN_SOLENOID, SOLENOID_AKTIF);
  solenoidAktif = true;
  tSolenoid = millis();

  Serial.printf(
    "[%lu ms] [SOLENOID] ON (buka, maks %d ms)\n",
    millis(),
    SOLENOID_PULSE_MS
  );
}

void solenoidOff() {
  digitalWrite(PIN_SOLENOID, SOLENOID_MATI);

  if (solenoidAktif) {
    Serial.printf(
      "[%lu ms] [SOLENOID] OFF (aktif %lu ms)\n",
      millis(),
      millis() - tSolenoid
    );
  }

  solenoidAktif = false;
}

// =====================================================
// MPU6050 TANPA LIBRARY TAMBAHAN
// =====================================================

float deviasiTerakhir = 0;
int hitungGuncang = 0;
float puncakGuncang = 0;

bool mpuBegin() {
  Wire.beginTransmission(0x68);

  Wire.write(0x6B);
  Wire.write(0x00);

  return Wire.endTransmission() == 0;
}

bool mpuRead(float &ax, float &ay, float &az) {
  Wire.beginTransmission(0x68);
  Wire.write(0x3B);

  if (Wire.endTransmission(false) != 0) {
    return false;
  }

  if (Wire.requestFrom(0x68, 6) != 6) {
    return false;
  }

  int16_t x = (Wire.read() << 8) | Wire.read();
  int16_t y = (Wire.read() << 8) | Wire.read();
  int16_t z = (Wire.read() << 8) | Wire.read();

  ax = x / 16384.0;
  ay = y / 16384.0;
  az = z / 16384.0;

  return true;
}

void mpuKalibrasi() {
  float sx = 0;
  float sy = 0;
  float sz = 0;

  float ax, ay, az;

  int jumlah = 0;

  logInfo("MPU6050: Memulai kalibrasi posisi...");

  for (int i = 0; i < 50; i++) {
    if (mpuRead(ax, ay, az)) {
      sx += ax;
      sy += ay;
      sz += az;

      jumlah++;
    }

    delay(10);
  }

  hitungGuncang = 0;
  puncakGuncang = 0;

  if (jumlah > 0) {
    baseAx = sx / jumlah;
    baseAy = sy / jumlah;
    baseAz = sz / jumlah;

    Serial.printf(
      "[%lu ms] [MPU6050] Kalibrasi OK | "
      "Ax=%.3f | Ay=%.3f | Az=%.3f g\n",
      millis(),
      baseAx,
      baseAy,
      baseAz
    );
  } else {
    logError("MPU6050: Kalibrasi gagal, data tidak terbaca");
  }
}

// Alarm hanya jika SHAKE_KONFIRMASI pembacaan beruntun melewati
// SHAKE_LIMIT. Lonjakan tunggal (tombol ditekan, pintu diketuk,
// kabel tersenggol) diabaikan.
bool adaGuncangan() {
  float ax, ay, az;

  if (!mpuRead(ax, ay, az)) {
    return false;
  }

  float d =
    fabs(ax - baseAx) +
    fabs(ay - baseAy) +
    fabs(az - baseAz);

  if (d > SHAKE_LIMIT) {
    hitungGuncang++;
    if (d > puncakGuncang) puncakGuncang = d;
  } else {
    hitungGuncang = 0;
    puncakGuncang = 0;
  }

  if (hitungGuncang >= SHAKE_KONFIRMASI) {
    deviasiTerakhir = puncakGuncang;
    hitungGuncang = 0;
    puncakGuncang = 0;
    return true;
  }

  return false;
}

// =====================================================
// AMBANG SUHU & KELEMBAPAN
// =====================================================

// Kembalikan 1 saat status baru AKTIF, -1 saat baru PULIH, 0 lainnya.
int ambangUpdate(bool &status, uint8_t &hitung, bool lewat, bool pulih) {
  bool syarat = status ? pulih : lewat;

  if (!syarat) {
    hitung = 0;
    return 0;
  }

  if (hitung < 255) hitung++;
  if (hitung < AMBANG_KONFIRMASI) return 0;

  hitung = 0;
  status = !status;
  return status ? 1 : -1;
}

void cekAmbangLingkungan() {
  if (!shtOk || isnan(suhu) || isnan(lembap)) return;

  struct Item {
    bool *status;
    uint8_t *hitung;
    bool lewat;
    bool pulih;
    const char *nama;
    float nilai;
    float batas;
    const char *satuan;
  };

  Item daftar[4] = {
    { &suhuTinggi, &hitSuhuTinggi, suhu > SUHU_MAKS,
      suhu < SUHU_MAKS - SUHU_HISTERESIS, "Suhu TINGGI", suhu, SUHU_MAKS, "C" },
    { &suhuRendah, &hitSuhuRendah, suhu < SUHU_MIN,
      suhu > SUHU_MIN + SUHU_HISTERESIS, "Suhu RENDAH", suhu, SUHU_MIN, "C" },
    { &lembapTinggi, &hitLembapTinggi, lembap > LEMBAP_MAKS,
      lembap < LEMBAP_MAKS - LEMBAP_HISTERESIS, "Kelembapan TINGGI", lembap, LEMBAP_MAKS, "%" },
    { &lembapRendah, &hitLembapRendah, lembap < LEMBAP_MIN,
      lembap > LEMBAP_MIN + LEMBAP_HISTERESIS, "Kelembapan RENDAH", lembap, LEMBAP_MIN, "%" },
  };

  bool adaBaru = false;

  for (int i = 0; i < 4; i++) {
    int r = ambangUpdate(*daftar[i].status, *daftar[i].hitung,
                         daftar[i].lewat, daftar[i].pulih);
    if (r == 1) {
      adaBaru = true;
      Serial.printf("[%lu ms] [WARN] LINGKUNGAN: %s %.1f %s (batas %.1f %s)\n",
                    millis(), daftar[i].nama, daftar[i].nilai, daftar[i].satuan,
                    daftar[i].batas, daftar[i].satuan);
    } else if (r == -1) {
      Serial.printf("[%lu ms] [INFO] LINGKUNGAN: %s sudah normal lagi (%.1f %s)\n",
                    millis(), daftar[i].nama, daftar[i].nilai, daftar[i].satuan);
    }
  }

  // Bunyi peringatan sekali saat ada ambang yang baru terlewati.
  // Tidak dibunyikan saat ALARM (buzzer sedang dipakai alarm).
  if (adaBaru && state != ALARM) {
    polaMulai(polaBuzzer, 2, 80, 120);
  }
}

// =====================================================
// LOG STATUS SENSOR
// =====================================================

void logSensorSHT31() {
  if (!shtOk) {
    Serial.println("[SHT31] Sensor tidak tersedia");
    return;
  }

  if (isnan(suhu) || isnan(lembap)) {
    Serial.println("[SHT31] Pembacaan data tidak valid");
    return;
  }

  Serial.printf(
    "[SHT31] Suhu: %.1f C | Kelembapan: %.1f %% | Ambang: %s%s%s%s\n",
    suhu,
    lembap,
    suhuTinggi ? "SUHU_TINGGI " : "",
    suhuRendah ? "SUHU_RENDAH " : "",
    lembapTinggi ? "LEMBAP_TINGGI " : "",
    lembapRendah ? "LEMBAP_RENDAH " : ""
  );
}

void logSensorMPU6050() {
  if (!mpuOk) {
    Serial.println("[MPU6050] Sensor tidak tersedia");
    return;
  }

  float ax, ay, az;

  if (!mpuRead(ax, ay, az)) {
    logError("MPU6050: Gagal membaca akselerometer");
    return;
  }

  float deviasi =
    fabs(ax - baseAx) +
    fabs(ay - baseAy) +
    fabs(az - baseAz);

  Serial.printf(
    "[MPU6050] Ax: %.3f g | Ay: %.3f g | Az: %.3f g"
    " | Deviasi: %.3f g\n",
    ax,
    ay,
    az,
    deviasi
  );
}

// =====================================================
// LOG STATUS AKTUATOR
// =====================================================

void logAktuator() {
  Serial.printf(
    "[SOLENOID] %s\n",
    solenoidAktif ? "ON (buka)" : "OFF (kunci)"
  );

  Serial.printf(
    "[LED HIJAU] %s | [LED PUTIH] %s | [LED STATUS GPIO%d] %s\n",
    digitalRead(PIN_LED_HIJAU) ? "ON" : "OFF",
    digitalRead(PIN_LED_PUTIH) ? "ON" : "OFF",
    PIN_LED_STATUS,
    digitalRead(PIN_LED_STATUS) ? "ON" : "OFF"
  );

  Serial.printf(
    "[BUZZER] %s\n",
    digitalRead(PIN_BUZZER) ? "ON" : "OFF"
  );
}

// =====================================================
// PIN: LOKAL (SAFE_PIN) ATAU DARI WEB (SALT + HASH)
// =====================================================

bool samaKonstan(const uint8_t *a, const uint8_t *b, size_t n) {
  uint8_t d = 0;
  for (size_t i = 0; i < n; i++) d |= a[i] ^ b[i];
  return d == 0;
}

void hitungSha256(const uint8_t *salt, size_t saltLen,
                  const char *pin, size_t pinLen, uint8_t out[32]) {
  mbedtls_sha256_context c;
  mbedtls_sha256_init(&c);
  mbedtls_sha256_starts(&c, 0);
  mbedtls_sha256_update(&c, salt, saltLen);
  mbedtls_sha256_update(&c, (const uint8_t *)pin, pinLen);
  mbedtls_sha256_finish(&c, out);
  mbedtls_sha256_free(&c);
}

bool hexKeBytes(const String &hex, uint8_t *out, size_t n) {
  if (hex.length() != n * 2) return false;
  for (size_t i = 0; i < n; i++) {
    char h[3] = { hex[2 * i], hex[2 * i + 1], 0 };
    char *akhir;
    long v = strtol(h, &akhir, 16);
    if (*akhir != '\0') return false;
    out[i] = (uint8_t)v;
  }
  return true;
}

// Test vector dari kontrak API (salt 00..0f, PIN 123412).
bool tesHashPin() {
  uint8_t salt[16], harap[32], hasil[32];
  hexKeBytes("000102030405060708090a0b0c0d0e0f", salt, 16);
  hexKeBytes("b7907980b8f62cf2abb80ed550638782d5fe34c3bf002042cb1031f6aa54d56d", harap, 32);
  hitungSha256(salt, 16, "123412", 6, hasil);
  return samaKonstan(hasil, harap, 32);
}

void muatPinWeb() {
  prefsPin.begin("jagabox-pin", true);
  PinWeb p = { false, {0}, {0}, 0 };
  p.versi = prefsPin.getUInt("ver", 0);
  if (prefsPin.getBool("ada", false) &&
      prefsPin.getBytes("salt", p.salt, 16) == 16 &&
      prefsPin.getBytes("hash", p.hash, 32) == 32) {
    p.ada = true;
  }
  prefsPin.end();

  xSemaphoreTake(pinMutex, portMAX_DELAY);
  pinWeb = p;
  xSemaphoreGive(pinMutex);

  Serial.printf("[%lu ms] [PIN] Sumber PIN: %s | versi config terpasang: %lu\n",
                millis(), p.ada ? "WEB (hash di flash)" : "LOKAL (SAFE_PIN)",
                (unsigned long)p.versi);
}

// Dipanggil dari task jaringan.
void simpanPinWeb(bool ada, const uint8_t *salt, const uint8_t *hash, uint32_t versi) {
  prefsPin.begin("jagabox-pin", false);
  prefsPin.putBool("ada", ada);
  prefsPin.putUInt("ver", versi);
  if (ada) {
    prefsPin.putBytes("salt", salt, 16);
    prefsPin.putBytes("hash", hash, 32);
  } else {
    prefsPin.remove("salt");
    prefsPin.remove("hash");
  }
  prefsPin.end();

  xSemaphoreTake(pinMutex, portMAX_DELAY);
  pinWeb.ada = ada;
  pinWeb.versi = versi;
  if (ada) {
    memcpy(pinWeb.salt, salt, 16);
    memcpy(pinWeb.hash, hash, 32);
  }
  xSemaphoreGive(pinMutex);
}

PinWeb salinPinWeb() {
  PinWeb p;
  xSemaphoreTake(pinMutex, portMAX_DELAY);
  p = pinWeb;
  xSemaphoreGive(pinMutex);
  return p;
}

uint32_t versiConfigTerpasang() {
  return salinPinWeb().versi;
}

bool pinWebAktif() {
  return salinPinWeb().ada;
}

int panjangPinAktif() {
  return pinWebAktif() ? PIN_PANJANG_WEB : PIN_PANJANG_LOKAL;
}

bool pinBisaDipakai() {
  return pinWebAktif() || pinLokalValid;
}

bool verifikasiPin(const String &input) {
  PinWeb p = salinPinWeb();

  if (p.ada) {
    uint8_t h[32];
    hitungSha256(p.salt, 16, input.c_str(), input.length(), h);
    return samaKonstan(h, p.hash, 32);
  }

  if (!pinLokalValid || input.length() != PIN_BENAR.length()) return false;
  return samaKonstan((const uint8_t *)input.c_str(),
                     (const uint8_t *)PIN_BENAR.c_str(), input.length());
}

// =====================================================
// LOG DIAGNOSTIK BERKALA
// =====================================================

void logStatusJaringan();

void logDiagnostik() {
  Serial.println();
  Serial.println("========== DIAGNOSTIK SMARTSAFE ==========");

  Serial.printf(
    "[SYSTEM] Uptime: %lu detik\n",
    millis() / 1000
  );

  Serial.printf(
    "[STATE] %s\n",
    namaState(state)
  );

  Serial.printf(
    "[REED] Pintu: %s\n",
    bacaPintuTertutup() ? "TUTUP" : "BUKA"
  );

  Serial.printf(
    "[SHT31] Status: %s\n",
    shtOk ? "OK" : "ERROR"
  );

  logSensorSHT31();

  Serial.printf(
    "[MPU6050] Status: %s\n",
    mpuOk ? "OK" : "ERROR"
  );

  logSensorMPU6050();

  byte versi = rfid.PCD_ReadRegister(MFRC522::VersionReg);

  Serial.printf(
    "[RFID] Versi register: 0x%02X | Status: %s\n",
    versi,
    (versi == 0x00 || versi == 0xFF)
      ? "PERIKSA KONEKSI"
      : "TERDETEKSI"
  );

  logAktuator();

  Serial.printf(
    "[BUTTON] Level mentah (1=lepas, 0=tekan): B1=%d B2=%d B3=%d B4=%d | PIN diketik: %u\n",
    digitalRead(PIN_BTN1), digitalRead(PIN_BTN2),
    digitalRead(PIN_BTN3), digitalRead(PIN_BTN4),
    pinInput.length()
  );

  Serial.printf(
    "[PIN] Sumber: %s | panjang %d | versi config %lu\n",
    pinWebAktif() ? "WEB" : "LOKAL",
    panjangPinAktif(),
    (unsigned long)versiConfigTerpasang()
  );

  Serial.printf(
    "[AKSES] Percobaan salah: %d/%d\n",
    percobaanSalah,
    MAX_SALAH
  );

  Serial.printf(
    "[CAM] UART2 TX pin: %d | RX pin: %d\n",
    CAM_TX,
    CAM_RX
  );

  logStatusJaringan();

  Serial.println("==========================================");
  Serial.println();
}

// =====================================================
// JARINGAN: Wi-Fi, NTP, HTTPS KE API JAGABOX (JB-008)
// =====================================================
// Semua request HTTPS jalan di task terpisah (Core 0), jadi
// RFID, reed, MPU, buzzer, dan TFT di loop() tidak ikut tertahan.
// Brankas tetap bekerja penuh walau Wi-Fi atau server mati.
//
// Yang dikirim/diambil (docs/system-design/device-communication.md):
//   GET  /device/whoami     sekali di awal, ulang tiap 30 dtk sampai OK
//   POST /device/heartbeat  tiap 30 dtk (membawa applied_config_version)
//   GET  /device/config     saat config_version server != versi terpasang
//   POST /device/telemetry  tiap 60 dtk (suhu, lembap, pintu, kunci)
//   POST /device/events     saat kejadian, antre di flash (maks 50)

static Preferences prefsNet;
static SemaphoreHandle_t eventMutex = nullptr;
static uint32_t bootCounter = 0;
static uint32_t ulidCounter = 0;

static volatile bool netWhoamiOk = false;
static volatile bool netNtpRequested = false;
static volatile int  netLastHeartbeatStatus = 0;
static volatile long netServerConfigVersion = -1;

struct EventItem {
  char id[27];
  char code[24];
  char at[25];
  char method[5];
  float peakG;
  bool hasPeak;
};

static EventItem eventBuf[EVENT_BUFFER_MAX];
static uint8_t eventCount = 0;
static uint8_t eventAttempts = 0;
static unsigned long eventNextAttemptMs = 0;

bool isPlaceholderConfig() {
  String ssid = String(WIFI_SSID);
  String token = String(DEVICE_TOKEN);
  String url = String(API_BASE_URL);
  return ssid == "your-wifi-name" ||
         ssid.length() == 0 ||
         !token.startsWith("jbx_dev_") ||
         url.indexOf("your-domain") >= 0;
}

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

String normalizedApiBase() {
  String base = String(API_BASE_URL);
  base.trim();
  while (base.endsWith("/")) base.remove(base.length() - 1);
  return base;
}

// ULID 26 karakter (Crockford Base32), unik lintas reboot berkat
// penghitung boot di NVS. Sama dengan generator di firmware kamera.
static const char CROCKFORD_B32[] = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

void generateUlid(char out[27]) {
  uint64_t tsMs = 0;
  struct timeval tv;
  if (gettimeofday(&tv, nullptr) == 0 && tv.tv_sec >= (time_t)MIN_VALID_EPOCH) {
    tsMs = ((uint64_t)tv.tv_sec * 1000ULL) + ((uint64_t)(tv.tv_usec / 1000));
  } else {
    ulidCounter++;
    tsMs = ((uint64_t)bootCounter << 24) ^ (uint64_t)millis() ^ ((uint64_t)ulidCounter << 12);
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

// ---------- Antrean event di flash (NVS) ----------

// Dipanggil dengan eventMutex sudah dipegang.
void simpanAntreanEvent() {
  prefsNet.begin("jagabox-ev", false);
  prefsNet.putUChar("count", eventCount);
  if (eventCount > 0) {
    prefsNet.putBytes("buf", eventBuf, sizeof(EventItem) * eventCount);
  } else {
    prefsNet.remove("buf");
  }
  prefsNet.end();
}

void muatAntreanEvent() {
  prefsNet.begin("jagabox-ev", true);
  uint8_t n = prefsNet.getUChar("count", 0);
  if (n > EVENT_BUFFER_MAX) n = 0;
  size_t want = sizeof(EventItem) * n;
  if (n > 0 && prefsNet.getBytes("buf", eventBuf, want) == want) {
    eventCount = n;
  } else {
    eventCount = 0;
  }
  prefsNet.end();

  if (eventCount > 0) {
    Serial.printf("[%lu ms] [NET] %u event belum terkirim dimuat dari flash\n",
                  millis(), eventCount);
  }
}

// Aman dipanggil dari loop(). method boleh nullptr; peakG < 0 = tidak dikirim.
void kirimEvent(const char *code, const char *method, float peakG) {
  EventItem ev = {};
  generateUlid(ev.id);
  strncpy(ev.code, code, sizeof(ev.code) - 1);
  formatIsoUtcNow(ev.at, sizeof(ev.at));
  if (method != nullptr) strncpy(ev.method, method, sizeof(ev.method) - 1);
  if (peakG >= 0) {
    ev.peakG = peakG > 16 ? 16 : peakG;
    ev.hasPeak = true;
  }

  if (eventMutex == nullptr ||
      xSemaphoreTake(eventMutex, pdMS_TO_TICKS(200)) != pdTRUE) {
    logWarning(String("NET: event ") + code + " gagal diantrekan (mutex)");
    return;
  }

  if (eventCount >= EVENT_BUFFER_MAX) {
    // Penuh: buang yang tertua supaya kejadian terbaru tetap tercatat.
    memmove(&eventBuf[0], &eventBuf[1], sizeof(EventItem) * (EVENT_BUFFER_MAX - 1));
    eventCount = EVENT_BUFFER_MAX - 1;
    logWarning("NET: antrean event penuh, event tertua dibuang");
  }

  eventBuf[eventCount++] = ev;
  simpanAntreanEvent();
  uint8_t n = eventCount;
  xSemaphoreGive(eventMutex);

  Serial.printf("[%lu ms] [NET] Event %s diantrekan (%u menunggu)\n",
                millis(), code, n);
}

// ---------- JSON mini (tanpa library tambahan) ----------
// Cukup untuk respons /device/config yang kunci-kuncinya unik.

// Posisi awal nilai untuk "key" (setelah ':' dan spasi), -1 bila tidak ada.
int jsonPosNilai(const String &s, const char *key, int dari = 0) {
  String cari = String("\"") + key + "\"";
  int i = s.indexOf(cari, dari);
  if (i < 0) return -1;
  i = s.indexOf(':', i + cari.length());
  if (i < 0) return -1;
  i++;
  while (i < (int)s.length() && isspace((unsigned char)s[i])) i++;
  return i < (int)s.length() ? i : -1;
}

bool jsonAmbilString(const String &s, const char *key, String &out, int dari = 0) {
  int i = jsonPosNilai(s, key, dari);
  if (i < 0 || s[i] != '"') return false;
  int j = s.indexOf('"', i + 1);
  if (j < 0) return false;
  out = s.substring(i + 1, j);
  return true;
}

bool jsonAmbilAngka(const String &s, const char *key, long &out, int dari = 0) {
  int i = jsonPosNilai(s, key, dari);
  if (i < 0 || !(isdigit((unsigned char)s[i]) || s[i] == '-')) return false;
  out = s.substring(i).toInt();
  return true;
}

// ---------- HTTP ----------

bool mulaiRequest(HTTPClient &http, WiFiClient &plainClient,
                  WiFiClientSecure &secureClient, const char *path) {
  String url = normalizedApiBase() + path;

  if (url.startsWith("https://")) {
#if ALLOW_INSECURE_LAB
    secureClient.setInsecure();
#else
    secureClient.useBuiltinCACertBundle();
#endif
    if (!http.begin(secureClient, url)) return false;
  } else if (url.startsWith("http://")) {
#if ALLOW_INSECURE_LAB
    if (!http.begin(plainClient, url)) return false;
#else
    logError("NET: HTTP polos ditolak (ALLOW_INSECURE_LAB = 0). Gunakan https://");
    return false;
#endif
  } else {
    logError("NET: API_BASE_URL harus diawali https://");
    return false;
  }

  http.setConnectTimeout(HTTP_CONNECT_TIMEOUT_MS);
  http.setTimeout(HTTP_READ_TIMEOUT_MS);
  http.addHeader("Authorization", String("Bearer ") + DEVICE_TOKEN);
  return true;
}

void logGagalHttp(WiFiClientSecure &secureClient, const char *what, int status, const String &body) {
  if (status < 0) {
    char err[128] = {0};
    int code = secureClient.lastError(err, sizeof(err));
    Serial.printf("[%lu ms] [WARN] NET: %s gagal (status %d) | TLS err %d: %s\n",
                  millis(), what, status, code, err[0] ? err : "-");
  } else if (status == 401) {
    Serial.printf("[%lu ms] [ERROR] NET: %s ditolak 401: cek DEVICE_TOKEN (key ESP32 Controller)\n",
                  millis(), what);
  } else if (status == 403) {
    Serial.printf("[%lu ms] [ERROR] NET: %s ditolak 403: token milik ESP32-CAM, bukan ESP32 Controller\n",
                  millis(), what);
  } else {
    Serial.printf("[%lu ms] [WARN] NET: %s gagal (HTTP %d) %s\n",
                  millis(), what, status, body.c_str());
  }
}

void netWhoami() {
  HTTPClient http;
  WiFiClient plainClient;
  WiFiClientSecure secureClient;
  if (!mulaiRequest(http, plainClient, secureClient, "/device/whoami")) return;

  int status = http.GET();
  String body = status > 0 ? http.getString() : "";
  http.end();

  if (status == 200) {
    netWhoamiOk = true;
    if (body.indexOf("\"esp32_cam\"") >= 0) {
      logError("NET: whoami OK tapi kind = esp32_cam. Pakai key ESP32 Controller di secrets.h!");
    } else {
      logInfo("NET: identitas terverifikasi (/device/whoami): " + body);
    }
  } else {
    logGagalHttp(secureClient, "GET /device/whoami", status, body);
  }
}

void netHeartbeat() {
  HTTPClient http;
  WiFiClient plainClient;
  WiFiClientSecure secureClient;
  if (!mulaiRequest(http, plainClient, secureClient, "/device/heartbeat")) return;
  http.addHeader("Content-Type", "application/json");

  int rssi = WiFi.RSSI();
  if (rssi > 0) rssi = 0;
  if (rssi < -127) rssi = -127;
  unsigned long uptimeSec = millis() / 1000UL;

  char payload[160];
  snprintf(payload, sizeof(payload),
           "{\"firmware_version\":\"%s\",\"rssi_dbm\":%d,\"uptime_s\":%lu,\"applied_config_version\":%lu}",
           FIRMWARE_VERSION, rssi, uptimeSec, (unsigned long)versiConfigTerpasang());

  int status = http.POST((uint8_t *)payload, strlen(payload));
  String body = status > 0 ? http.getString() : "";
  http.end();
  netLastHeartbeatStatus = status;

  if (status == 200) {
    long ver = -1;
    if (!jsonAmbilAngka(body, "config_version", ver)) ver = -1;
    if (ver != netServerConfigVersion) {
      netServerConfigVersion = ver;
      if (ver >= 0 && (uint32_t)ver != versiConfigTerpasang()) {
        logInfo("NET: server punya config versi " + String(ver) +
                ", terpasang versi " + String(versiConfigTerpasang()) + ". Mengambil /device/config");
      }
    }
    Serial.printf("[%lu ms] [HEARTBEAT] OK (200) | RSSI: %d dBm | Uptime: %lu s | config %ld/%lu\n",
                  millis(), rssi, uptimeSec, ver, (unsigned long)versiConfigTerpasang());
  } else {
    logGagalHttp(secureClient, "POST /device/heartbeat", status, body);
  }
}

// Ambil Safe PIN dari web. Kembalikan true bila selesai (diterapkan atau
// memang tidak perlu), false bila perlu dicoba lagi.
bool netAmbilConfig(unsigned long &tungguMs) {
  HTTPClient http;
  WiFiClient plainClient;
  WiFiClientSecure secureClient;
  tungguMs = CONFIG_RETRY_MS;
  if (!mulaiRequest(http, plainClient, secureClient, "/device/config")) return false;

  int status = http.GET();
  String body = status > 0 ? http.getString() : "";
  http.end();

  if (status != 200) {
    logGagalHttp(secureClient, "GET /device/config", status, body);
    if (status == 404) tungguMs = CONFIG_RETRY_LAMA_MS;
    return false;
  }

  long cv = -1;
  if (!jsonAmbilAngka(body, "config_version", cv) || cv < 0) {
    logError("NET: /device/config tanpa config_version yang valid: " + body);
    tungguMs = CONFIG_RETRY_LAMA_MS;
    return false;
  }

  String mode;
  jsonAmbilString(body, "pin_mode", mode);

  if (mode == "firmware_default") {
    simpanPinWeb(false, nullptr, nullptr, (uint32_t)cv);
    pinWebBaruDiterapkan = true;
    logInfo("PIN: server minta kembali ke SAFE_PIN firmware (config v" + String(cv) + ")");
    return true;
  }

  int posSp = jsonPosNilai(body, "safe_pin");
  if (posSp < 0 || body[posSp] != '{') {
    // safe_pin null / tidak ada tanpa pin_mode: jangan ubah PIN yang sekarang.
    logWarning("NET: /device/config tanpa safe_pin, PIN lama tetap dipakai: " + body);
    tungguMs = CONFIG_RETRY_LAMA_MS;
    return false;
  }

  int akhirSp = body.indexOf('}', posSp);
  String sp = body.substring(posSp, akhirSp < 0 ? body.length() : akhirSp + 1);

  String alg, saltHex, hashHex;
  uint8_t salt[16], hash[32];
  jsonAmbilString(sp, "algorithm", alg);
  jsonAmbilString(sp, "salt", saltHex);
  jsonAmbilString(sp, "hash", hashHex);
  saltHex.toLowerCase();
  hashHex.toLowerCase();

  if (alg != "sha256" || !hexKeBytes(saltHex, salt, 16) || !hexKeBytes(hashHex, hash, 32)) {
    logError("NET: format safe_pin tidak dikenal (butuh sha256, salt 16 byte hex, hash 32 byte hex): " + sp);
    tungguMs = CONFIG_RETRY_LAMA_MS;
    return false;
  }

  simpanPinWeb(true, salt, hash, (uint32_t)cv);
  pinWebBaruDiterapkan = true;
  logInfo("PIN: Safe PIN dari web diterapkan (config v" + String(cv) + ")");
  return true;
}

void netTelemetry() {
  HTTPClient http;
  WiFiClient plainClient;
  WiFiClientSecure secureClient;
  if (!mulaiRequest(http, plainClient, secureClient, "/device/telemetry")) return;
  http.addHeader("Content-Type", "application/json");

  // Salinan nilai dari loop(); float 32-bit dibaca utuh di ESP32.
  float t = suhu;
  float h = lembap;
  bool sensorValid = shtOk && !isnan(t) && !isnan(h);
  bool pintuTutup = bacaPintuTertutup();
  bool terkunci = (state != TERBUKA);

  char at[25];
  formatIsoUtcNow(at, sizeof(at));

  char tStr[16], hStr[16];
  if (sensorValid) {
    snprintf(tStr, sizeof(tStr), "%.1f", t);
    snprintf(hStr, sizeof(hStr), "%.1f", h < 0 ? 0 : (h > 100 ? 100 : h));
  } else {
    strcpy(tStr, "null");
    strcpy(hStr, "null");
  }

  char payload[256];
  if (at[0] != '\0') {
    snprintf(payload, sizeof(payload),
             "{\"occurred_at\":\"%s\",\"temperature_c\":%s,\"humidity_pct\":%s,"
             "\"door\":\"%s\",\"lock\":\"%s\"}",
             at, tStr, hStr, pintuTutup ? "closed" : "open", terkunci ? "locked" : "unlocked");
  } else {
    // Jam belum sinkron: occurred_at harus DIHILANGKAN, bukan null.
    snprintf(payload, sizeof(payload),
             "{\"temperature_c\":%s,\"humidity_pct\":%s,\"door\":\"%s\",\"lock\":\"%s\"}",
             tStr, hStr, pintuTutup ? "closed" : "open", terkunci ? "locked" : "unlocked");
  }

  int status = http.POST((uint8_t *)payload, strlen(payload));
  String body = (status > 0 && status != 204) ? http.getString() : "";
  http.end();

  if (status == 204) {
    Serial.printf("[%lu ms] [TELEMETRY] OK (204) | %s C | %s %% | pintu %s | %s\n",
                  millis(), tStr, hStr, pintuTutup ? "closed" : "open",
                  terkunci ? "locked" : "unlocked");
  } else {
    logGagalHttp(secureClient, "POST /device/telemetry", status, body);
  }
}

unsigned long backoffEventMs(uint8_t attempts, int retryAfterSec) {
  if (retryAfterSec > 0) {
    unsigned long w = (unsigned long)retryAfterSec * 1000UL;
    return w > 300000UL ? 300000UL : w;
  }
  if (attempts <= 1) return 5000UL;
  if (attempts == 2) return 15000UL;
  if (attempts == 3) return 30000UL;
  return 60000UL;
}

// Kirim satu event tertua. Aturan retry sesuai api-contracts.md 4.2.1.
void netKirimSatuEvent() {
  if ((long)(millis() - eventNextAttemptMs) < 0) return;

  EventItem ev;
  if (xSemaphoreTake(eventMutex, pdMS_TO_TICKS(100)) != pdTRUE) return;
  if (eventCount == 0) {
    xSemaphoreGive(eventMutex);
    return;
  }
  ev = eventBuf[0];
  xSemaphoreGive(eventMutex);

  char payload[256];
  int n = snprintf(payload, sizeof(payload), "{\"event_id\":\"%s\",\"code\":\"%s\"", ev.id, ev.code);
  if (ev.at[0] != '\0') {
    n += snprintf(payload + n, sizeof(payload) - n, ",\"occurred_at\":\"%s\"", ev.at);
  }
  if (ev.method[0] != '\0') {
    n += snprintf(payload + n, sizeof(payload) - n, ",\"payload\":{\"method\":\"%s\"}", ev.method);
  } else if (ev.hasPeak) {
    n += snprintf(payload + n, sizeof(payload) - n, ",\"payload\":{\"peak_g\":%.2f}", ev.peakG);
  }
  snprintf(payload + n, sizeof(payload) - n, "}");

  HTTPClient http;
  WiFiClient plainClient;
  WiFiClientSecure secureClient;
  const char *collectKeys[] = { "Retry-After" };

  if (!mulaiRequest(http, plainClient, secureClient, "/device/events")) {
    eventNextAttemptMs = millis() + 30000UL;
    return;
  }
  http.collectHeaders(collectKeys, 1);
  http.addHeader("Content-Type", "application/json");

  int status = http.POST((uint8_t *)payload, strlen(payload));
  int retryAfterSec = http.header("Retry-After").toInt();
  String body = (status > 0 && (status < 200 || status >= 300)) ? http.getString() : "";
  http.end();

  bool buang = false;
  if (status >= 200 && status < 300) {
    Serial.printf("[%lu ms] [EVENT] Terkirim (%d) | %s | %s\n", millis(), status, ev.code, ev.id);
    buang = true;
  } else if (status == 400 || status == 413 || status == 415 || status == 422) {
    Serial.printf("[%lu ms] [ERROR] NET: event %s ditolak permanen (HTTP %d), dibuang | %s\n",
                  millis(), ev.code, status, body.c_str());
    buang = true;
  } else {
    logGagalHttp(secureClient, "POST /device/events", status, body);
    if (eventAttempts < 255) eventAttempts++;
    unsigned long waitMs = (status == 403) ? 300000UL : backoffEventMs(eventAttempts, retryAfterSec);
    eventNextAttemptMs = millis() + waitMs;
    Serial.printf("[%lu ms] [NET] Event %s diulang dalam %lu dtk\n", millis(), ev.code, waitMs / 1000UL);
  }

  if (buang) {
    eventAttempts = 0;
    eventNextAttemptMs = millis();
    if (xSemaphoreTake(eventMutex, pdMS_TO_TICKS(200)) == pdTRUE) {
      // Pastikan yang dibuang memang event yang tadi dikirim.
      if (eventCount > 0 && strcmp(eventBuf[0].id, ev.id) == 0) {
        memmove(&eventBuf[0], &eventBuf[1], sizeof(EventItem) * (eventCount - 1));
        eventCount--;
        simpanAntreanEvent();
      }
      xSemaphoreGive(eventMutex);
    }
  }
}

void networkTask(void *param) {
  (void)param;
  unsigned long lastWifiAttemptMs = 0;
  unsigned long lastHeartbeatMs = millis() - HEARTBEAT_INTERVAL_MS;
  unsigned long lastTelemetryMs = millis() - TELEMETRY_INTERVAL_MS;
  unsigned long lastWhoamiMs = millis() - WHOAMI_RETRY_MS;
  unsigned long configNextMs = millis();

  for (;;) {
    if (WiFi.status() != WL_CONNECTED) {
      unsigned long nowMs = millis();
      if (nowMs - lastWifiAttemptMs >= WIFI_RETRY_INTERVAL_MS) {
        lastWifiAttemptMs = nowMs;
        logInfo(String("NET: menghubungkan ke Wi-Fi ") + WIFI_SSID);
        WiFi.reconnect();
      }
      vTaskDelay(pdMS_TO_TICKS(500));
      continue;
    }

    if (!netNtpRequested) {
      netNtpRequested = true;
      configTime(0, 0, "pool.ntp.org", "time.google.com");
      logInfo("NET: Wi-Fi terhubung (" + WiFi.localIP().toString() + "), sinkron NTP...");
    }

    unsigned long nowMs = millis();

    if (!netWhoamiOk && nowMs - lastWhoamiMs >= WHOAMI_RETRY_MS) {
      lastWhoamiMs = nowMs;
      netWhoami();
    }

    nowMs = millis();
    if (nowMs - lastHeartbeatMs >= HEARTBEAT_INTERVAL_MS) {
      lastHeartbeatMs = nowMs;
      netHeartbeat();
    }

    // Ambil Safe PIN bila versi di server beda dengan yang terpasang.
    long target = netServerConfigVersion;
    nowMs = millis();
    if (target >= 0 && (uint32_t)target != versiConfigTerpasang() &&
        (long)(nowMs - configNextMs) >= 0) {
      unsigned long tunggu = CONFIG_RETRY_MS;
      if (netAmbilConfig(tunggu)) {
        lastHeartbeatMs = millis() - HEARTBEAT_INTERVAL_MS;  // lapor versi baru segera
      }
      configNextMs = millis() + tunggu;
    }

    nowMs = millis();
    if (nowMs - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
      lastTelemetryMs = nowMs;
      netTelemetry();
    }

    netKirimSatuEvent();
    vTaskDelay(pdMS_TO_TICKS(100));
  }
}

void netSetup() {
  prefsNet.begin("jagabox-net", false);
  bootCounter = prefsNet.getUInt("boots", 0) + 1;
  prefsNet.putUInt("boots", bootCounter);
  prefsNet.end();

  eventMutex = xSemaphoreCreateMutex();
  muatAntreanEvent();

  if (isPlaceholderConfig()) {
    logWarning("NET: secrets.h belum diisi (WIFI_SSID, WIFI_PASS, API_BASE_URL, DEVICE_TOKEN). "
               "Brankas tetap jalan offline.");
    return;
  }

  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  xTaskCreatePinnedToCore(networkTask, "net_worker", 12288, nullptr, 1, nullptr, 0);
  logInfo("NET: task jaringan dimulai di Core 0");
}

void logStatusJaringan() {
  if (isPlaceholderConfig()) {
    Serial.println("[NET] Nonaktif (secrets.h belum diisi)");
    return;
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("[NET] Wi-Fi: %s (RSSI %d dBm) | NTP: %s | Whoami: %s\n",
                  WiFi.localIP().toString().c_str(), WiFi.RSSI(),
                  isClockSynced() ? "OK" : "BELUM",
                  netWhoamiOk ? "OK" : "BELUM");
  } else {
    Serial.println("[NET] Wi-Fi: TERPUTUS");
  }
  Serial.printf("[NET] Heartbeat terakhir: %d | Event menunggu: %u/%d | Config server: %ld\n",
                netLastHeartbeatStatus, eventCount, EVENT_BUFFER_MAX,
                (long)netServerConfigVersion);
}

// =====================================================
// LAYAR SEMENTARA (OVERLAY)
// =====================================================

void tampilkanOverlay(JenisOverlay jenis, const char *sub, const char *baris3, unsigned long lamaMs) {
  overlayJenis = jenis;
  strncpy(overlaySub, sub, sizeof(overlaySub) - 1);
  overlaySub[sizeof(overlaySub) - 1] = '\0';
  strncpy(overlayBaris3, baris3, sizeof(overlayBaris3) - 1);
  overlayBaris3[sizeof(overlayBaris3) - 1] = '\0';
  tOverlaySampai = millis() + lamaMs;
}

void hapusOverlay() {
  overlayJenis = OVERLAY_TIDAK;
}

bool overlayAktif() {
  if (overlayJenis == OVERLAY_TIDAK) return false;
  if ((long)(millis() - tOverlaySampai) >= 0) {
    overlayJenis = OVERLAY_TIDAK;
    return false;
  }
  return true;
}

// =====================================================
// AKSI BRANKAS
// =====================================================

void bukaKunci() {
  logInfo("Akses valid: membuka kunci brankas");

  hapusOverlay();
  state = TERBUKA;

  percobaanSalah = 0;
  pintuPernahDibuka = false;

  tUnlock = millis();

  solenoidOn();

  polaStop(polaLedStatus);
  polaStop(polaBuzzer);
  digitalWrite(PIN_LED_HIJAU, HIGH);
  digitalWrite(PIN_LED_PUTIH, LOW);
  digitalWrite(PIN_BUZZER, LOW);

  logInfo("LED hijau ON | LED putih OFF | BUZZER OFF");

  beep(1, 120);

  logInfo("Brankas berhasil masuk status TERBUKA");
}

void kunci() {
  logInfo("Mengunci kembali brankas");

  solenoidOff();

  digitalWrite(PIN_LED_HIJAU, LOW);
  logInfo("LED hijau OFF");

  // Tunggu getaran pintu/solenoid reda agar
  // tidak ikut terbaca saat kalibrasi MPU.
  delay(SOLENOID_SETTLE);

  if (mpuOk) {
    mpuKalibrasi();
  }

  // State diubah SETELAH kalibrasi, supaya getaran
  // tidak memicu alarm "Brankas diguncang".
  state = TERKUNCI;
  tStandbyKedip = millis();

  logInfo("Brankas terkunci");
}

void picuAlarm(const String &alasan) {
  if (state == ALARM) {
    return;
  }

  hapusOverlay();
  state = ALARM;
  alasanAlarm = alasan;

  // Buzzer dan LED dipegang pola kedip alarm di loop().
  polaStop(polaBuzzer);
  polaStop(polaLedStatus);

  logWarning("ALARM AKTIF: " + alasan);

  // Pastikan kunci tetap tertutup saat alarm.
  if (solenoidAktif) {
    solenoidOff();
  }

  // Kirim perintah ke ESP32-CAM dengan alasan alarm
  // (device-communication.md bagian 6: CAPTURE:PINTU / GUNCANG / AKSES).
  const char *perintahCam = "CAPTURE:PINTU";
  if (alasan == "Brankas diguncang") {
    perintahCam = "CAPTURE:GUNCANG";
  } else if (alasan == "Akses salah 3x") {
    perintahCam = "CAPTURE:AKSES";
  }
  Serial2.println(perintahCam);

  logInfo(
    String("Perintah ") + perintahCam + " dikirim ke ESP32-CAM melalui UART2"
  );

  // Catatan: ini hanya konfirmasi pengiriman dari sisi ESP32,
  // bukan konfirmasi bahwa ESP32-CAM berhasil mengambil gambar.
}

void aksesGagal(const String &sumber, const char *metode) {
  percobaanSalah++;

  Serial.printf(
    "[%lu ms] [AKSES] %s DITOLAK (%d/%d)\n",
    millis(),
    sumber.c_str(),
    percobaanSalah,
    MAX_SALAH
  );

  kirimEvent("access.denied", metode, -1);

  if (percobaanSalah >= MAX_SALAH && state != ALARM) {
    kirimEvent("alarm.access_failed", metode, -1);
    picuAlarm("Akses salah 3x");
    return;
  }

  // Umpan balik DITOLAK: layar + buzzer 1x + LED merah kedip cepat 3x.
  char baris3[32];
  if (state == ALARM) {
    snprintf(baris3, sizeof(baris3), "Alarm tetap aktif");
  } else {
    snprintf(baris3, sizeof(baris3), "Percobaan %d dari %d", percobaanSalah, MAX_SALAH);
  }
  tampilkanOverlay(OVERLAY_DITOLAK,
                   strcmp(metode, "pin") == 0 ? "PIN salah" : "Kartu tidak dikenal",
                   baris3, DITOLAK_TAMPIL_MS);

  if (state != ALARM) {
    polaMulai(polaBuzzer, 1, DITOLAK_BEEP_MS, 0);
    polaMulai(polaLedStatus, 3, DITOLAK_KEDIP_MS, DITOLAK_KEDIP_MS);
  }
}

// =====================================================
// BUTTON / PIN
// =====================================================

void setupButton() {
  for (int i = 0; i < 4; i++) {
    pinMode(BTN_PINS[i], INPUT);   // GPIO34-39 tidak punya pull-up internal
  }

  // Tombol yang terbaca ditekan terus selama 200 ms saat boot
  // dianggap bermasalah (pull-up lepas / kaki tombol salah).
  int hitungTekan[4] = { 0, 0, 0, 0 };
  for (int n = 0; n < 20; n++) {
    for (int i = 0; i < 4; i++) {
      if (digitalRead(BTN_PINS[i]) == BTN_TEKAN_LEVEL) hitungTekan[i]++;
    }
    delay(10);
  }

  for (int i = 0; i < 4; i++) {
    if (hitungTekan[i] == 20) {
      btnNonaktif[i] = true;
      btnTUbah[i] = millis();
      Serial.printf(
        "[%lu ms] [ERROR] BUTTON %d (GPIO%d) terbaca DITEKAN terus saat boot. "
        "Dinonaktifkan sampai terbaca lepas 1 dtk. Cek resistor 10k ke 3V3 dan kaki tombol (pakai diagonal).\n",
        millis(), i + 1, BTN_PINS[i]
      );
    } else {
      Serial.printf("[%lu ms] [BUTTON] %d (GPIO%d) OK\n", millis(), i + 1, BTN_PINS[i]);
    }
  }

#ifdef SAFE_PIN_DEFAULT
  logWarning("BUTTON: SAFE_PIN masih default (1324). Isi #define SAFE_PIN di secrets.h");
#endif

  // SAFE_PIN harus 4-8 digit dan hanya berisi 1-4.
  PIN_PANJANG_LOKAL = PIN_BENAR.length();
  pinLokalValid = (PIN_PANJANG_LOKAL >= 4 && PIN_PANJANG_LOKAL <= 8);
  for (int i = 0; i < PIN_PANJANG_LOKAL; i++) {
    char c = PIN_BENAR[i];
    if (c < '1' || c > '4') pinLokalValid = false;
  }

  if (pinLokalValid) {
    Serial.printf("[%lu ms] [BUTTON] PIN lokal %d digit siap\n", millis(), PIN_PANJANG_LOKAL);
  } else {
    logError("BUTTON: SAFE_PIN tidak valid (harus 4-8 digit, hanya angka 1-4). "
             "PIN lokal dimatikan; PIN dari web tetap bisa dipakai.");
  }

  if (PIN_PANJANG_WEB != PIN_PANJANG_LOKAL) {
    Serial.printf("[%lu ms] [WARN] PIN: panjang PIN web (%d) beda dengan SAFE_PIN (%d)\n",
                  millis(), PIN_PANJANG_WEB, PIN_PANJANG_LOKAL);
  }
}

// Kembalikan nomor tombol (1-4) yang BARU ditekan, 0 jika tidak ada.
int bacaTombolBaru() {
  unsigned long now = millis();
  int hasil = 0;

  for (int i = 0; i < 4; i++) {
    bool tekan = digitalRead(BTN_PINS[i]) == BTN_TEKAN_LEVEL;

    if (btnNonaktif[i]) {
      // Aktif lagi setelah terbaca LEPAS stabil 1 detik.
      if (tekan) {
        btnTUbah[i] = now;
      } else if (now - btnTUbah[i] >= 1000) {
        btnNonaktif[i] = false;
        btnMentah[i] = false;
        btnStabil[i] = false;
        Serial.printf("[%lu ms] [BUTTON] %d (GPIO%d) sudah lepas, diaktifkan lagi\n",
                      millis(), i + 1, BTN_PINS[i]);
      }
      continue;
    }

    if (tekan != btnMentah[i]) {
      btnMentah[i] = tekan;
      btnTUbah[i] = now;
    } else if (now - btnTUbah[i] >= BTN_DEBOUNCE_MS && tekan != btnStabil[i]) {
      btnStabil[i] = tekan;
      if (tekan && hasil == 0) hasil = i + 1;
    }
  }

  return hasil;
}

void resetPinInput(const char *alasan) {
  if (pinInput.length() > 0 || rfidMenungguPin) {
    logInfo(String("PIN: input direset (") + alasan + ")");
  }
  pinInput = "";
  rfidMenungguPin = false;
}

// Dipakai bersama oleh RFID dan button saat TERBUKA.
void cobaKunciManual(const char *sumber) {
  if (millis() - tUnlock < RFID_RELOCK_GUARD) {
    logInfo(String(sumber) + ": Baru saja dibuka, diabaikan");
  } else if (bacaPintuTertutup()) {
    logInfo(String(sumber) + ": Kunci manual");
    kunci();
  } else {
    logWarning(String(sumber) + ": Tutup pintu dulu sebelum mengunci");
    beep(3, 50);
  }
}

void cekButton() {
  unsigned long now = millis();

  if (pinInput.length() > 0 && now - tPinInput >= PIN_TIMEOUT) {
    resetPinInput("timeout");
  }

#if MODE_AKSES == MODE_AKSES_RFID_LALU_PIN
  if (rfidMenungguPin && now - tRfidOk >= RFID_PIN_WINDOW) {
    resetPinInput("waktu isi PIN habis, tap kartu lagi");
    beep(1, 200);
  }
#endif

  int d = bacaTombolBaru();
  if (d == 0) return;

  Serial.printf("[%lu ms] [BUTTON] Tombol %d ditekan\n", millis(), d);

  if (state == TERBUKA) {
    cobaKunciManual("BUTTON");
    return;
  }

  if (!pinBisaDipakai()) {
    logWarning("BUTTON: tidak ada PIN yang valid (lokal/web), input PIN diabaikan");
    beep(1, 50);
    return;
  }

  if (state == ALARM) {
    logWarning("BUTTON: PIN diabaikan saat ALARM, gunakan kartu valid");
    beep(1, 50);
    return;
  }

#if MODE_AKSES == MODE_AKSES_RFID_LALU_PIN
  if (!rfidMenungguPin) {
    logInfo("BUTTON: tap kartu dulu sebelum PIN");
    beep(1, 50);
    return;
  }
#endif

  hapusOverlay();
  pinInput += char('0' + d);
  tPinInput = now;
  beep(1, 30);

  if ((int)pinInput.length() < panjangPinAktif()) return;

  bool benar = verifikasiPin(pinInput);
  pinInput = "";
  rfidMenungguPin = false;

  if (benar) {
    logInfo(String("PIN: BENAR (sumber ") + (pinWebAktif() ? "web" : "lokal") + ")");
    kirimEvent("access.granted", nullptr, -1);
    bukaKunci();
  } else {
    aksesGagal("PIN", "pin");
  }
}

// =====================================================
// RFID RC522
// =====================================================

void cekRFID() {
  if (!rfid.PICC_IsNewCardPresent()) {
    return;
  }

  if (!rfid.PICC_ReadCardSerial()) {
    logWarning("RFID: Kartu terdeteksi tetapi UID gagal dibaca");
    return;
  }

  String uid = "";

  for (byte i = 0; i < rfid.uid.size; i++) {
    if (rfid.uid.uidByte[i] < 0x10) {
      uid += "0";
    }

    uid += String(rfid.uid.uidByte[i], HEX);

    if (i < rfid.uid.size - 1) {
      uid += " ";
    }
  }

  uid.toUpperCase();

  Serial.printf(
    "[%lu ms] [RFID] UID kartu: %s\n",
    millis(),
    uid.c_str()
  );

  bool valid = false;

  for (int i = 0; i < JUMLAH_UID; i++) {
    if (uid == UID_VALID[i]) {
      valid = true;
      break;
    }
  }

  if (valid) {
    logInfo("RFID: Kartu VALID");

    if (state == ALARM) {
      kirimEvent("alarm.cleared", "rfid", -1);
      resetPinInput("alarm dimatikan kartu");
      kirimEvent("access.granted", nullptr, -1);
      bukaKunci();
    } else if (state == TERKUNCI) {
#if MODE_AKSES == MODE_AKSES_RFID_LALU_PIN
      hapusOverlay();
      pinInput = "";
      rfidMenungguPin = true;
      tRfidOk = millis();
      beep(1, 80);
      logInfo("RFID: kartu OK, menunggu PIN");
#else
      resetPinInput("akses via kartu");
      kirimEvent("access.granted", nullptr, -1);
      bukaKunci();
#endif
    } else {
      cobaKunciManual("RFID");
    }
  } else {
    logWarning("RFID: Kartu TIDAK DIKENAL");
    aksesGagal("Kartu RFID", "rfid");
  }

  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
}

// =====================================================
// TFT GC9A01: isi model tampilan
// =====================================================

UiModel uiModel;

void salinTeks(char *dst, size_t n, const char *src) {
  strncpy(dst, src, n - 1);
  dst[n - 1] = '\0';
}

void susunModelUi(UiModel &m) {
  m.envValid = shtOk && !isnan(suhu) && !isnan(lembap);
  m.suhu = suhu;
  m.lembap = lembap;
  m.suhuWarn = suhuTinggi || suhuRendah;
  m.lembapWarn = lembapTinggi || lembapRendah;

  if (isPlaceholderConfig() || WiFi.status() != WL_CONNECTED) {
    m.net = 0;
  } else {
    m.net = (netLastHeartbeatStatus == 200) ? 2 : 1;
  }

  m.tampilTitik = false;
  m.baris3[0] = '\0';
  m.warnaBaris3 = UiWarna::REDUP;
  m.progres = 1.0f;
  m.pinPanjang = panjangPinAktif();
  m.pinDiketik = pinInput.length();

  // ---------- Layar sementara ----------
  if (overlayAktif()) {
    if (overlayJenis == OVERLAY_DITOLAK) {
      m.layar = UI_DITOLAK;
      m.ikon = IKON_SILANG;
      salinTeks(m.judul, sizeof(m.judul), "DITOLAK");
      m.warnaJudul = UiWarna::MERAH;
      m.warnaAksen = UiWarna::MERAH;
      m.warnaCincin = UiWarna::MERAH;
      m.warnaCincinDasar = UiWarna::MERAH_GELAP;
      // Cincin menyusut selama layar DITOLAK tampil.
      long sisa = (long)(tOverlaySampai - millis());
      m.progres = sisa <= 0 ? 0 : (float)sisa / DITOLAK_TAMPIL_MS;
      m.progres = roundf(m.progres * 60) / 60;
      m.warnaSub = UiWarna::TEKS;
      m.warnaBaris3 = UiWarna::KUNING;
    } else {
      m.layar = UI_INFO;
      m.ikon = IKON_CENTANG;
      salinTeks(m.judul, sizeof(m.judul), "PIN BARU");
      m.warnaJudul = UiWarna::TEKS;
      m.warnaAksen = UiWarna::BIRU;
      m.warnaCincin = UiWarna::BIRU;
      m.warnaCincinDasar = UiWarna::BIRU;
      m.warnaSub = UiWarna::REDUP;
    }
    salinTeks(m.sub, sizeof(m.sub), overlaySub);
    salinTeks(m.baris3, sizeof(m.baris3), overlayBaris3);
    return;
  }

  switch (state) {
    case TERKUNCI: {
      m.layar = UI_TERKUNCI;
      m.ikon = IKON_GEMBOK_TUTUP;
      salinTeks(m.judul, sizeof(m.judul), "TERKUNCI");
      m.warnaJudul = UiWarna::TEKS;
      m.warnaAksen = UiWarna::BIRU;
      m.warnaCincin = UiWarna::BIRU;
      m.warnaCincinDasar = UiWarna::BIRU_REDUP;

      bool pinOk = pinBisaDipakai();
      // Cincin terisi mengikuti jumlah digit PIN yang sudah diketik.
      m.progres = (pinOk && m.pinPanjang > 0)
                    ? (float)m.pinDiketik / m.pinPanjang : 0.0f;
      m.tampilTitik = pinOk;

#if MODE_AKSES == MODE_AKSES_RFID_LALU_PIN
      if (rfidMenungguPin) {
        salinTeks(m.sub, sizeof(m.sub), "Kartu OK, masukkan PIN");
        m.warnaSub = UiWarna::BIRU;
      } else
#endif
      if (m.pinDiketik > 0) {
        salinTeks(m.sub, sizeof(m.sub), "Masukkan PIN");
        m.warnaSub = UiWarna::BIRU;
      } else if (percobaanSalah > 0) {
        snprintf(m.sub, sizeof(m.sub), "Salah %d dari %d", percobaanSalah, MAX_SALAH);
        m.warnaSub = UiWarna::KUNING;
      } else {
#if MODE_AKSES == MODE_AKSES_RFID_LALU_PIN
        salinTeks(m.sub, sizeof(m.sub), "Tap kartu, lalu PIN");
#else
        salinTeks(m.sub, sizeof(m.sub), pinOk ? "Tap kartu atau ketik PIN" : "Tap kartu untuk membuka");
#endif
        m.warnaSub = UiWarna::REDUP;
      }
      if (!pinOk) {
        salinTeks(m.baris3, sizeof(m.baris3), "PIN nonaktif");
      }
      break;
    }

    case TERBUKA: {
      m.layar = UI_TERBUKA;
      m.ikon = IKON_GEMBOK_BUKA;
      salinTeks(m.judul, sizeof(m.judul), "TERBUKA");
      m.warnaJudul = UiWarna::HIJAU;
      m.warnaAksen = UiWarna::HIJAU;
      m.warnaCincin = UiWarna::HIJAU;
      m.warnaCincinDasar = UiWarna::JALUR;
      m.warnaSub = UiWarna::TEKS;

      bool tutup = bacaPintuTertutup();
      if (solenoidAktif && !pintuPernahDibuka) {
        unsigned long jalan = millis() - tSolenoid;
        unsigned long sisa = jalan >= SOLENOID_PULSE_MS ? 0 : SOLENOID_PULSE_MS - jalan;
        m.progres = (float)sisa / SOLENOID_PULSE_MS;
        m.progres = roundf(m.progres * 90) / 90;    // batasi gambar ulang
        snprintf(m.sub, sizeof(m.sub), "Buka pintu dalam %lu dtk", (sisa + 999) / 1000);
      } else {
        salinTeks(m.sub, sizeof(m.sub), tutup ? "Pintu tertutup" : "Pintu terbuka");
      }
      salinTeks(m.baris3, sizeof(m.baris3),
                tutup ? "Kartu / tombol = kunci" : "Tutup pintu untuk mengunci");
      break;
    }

    case ALARM:
    default: {
      m.layar = UI_ALARM;
      m.ikon = IKON_PERINGATAN;
      salinTeks(m.judul, sizeof(m.judul), "ALARM");
      m.warnaJudul = UiWarna::MERAH;
      m.warnaAksen = UiWarna::MERAH;
      m.warnaCincin = blinkOn ? UiWarna::MERAH : UiWarna::MERAH_GELAP;
      m.warnaCincinDasar = m.warnaCincin;
      salinTeks(m.sub, sizeof(m.sub), alasanAlarm.c_str());
      m.warnaSub = UiWarna::KUNING;
      salinTeks(m.baris3, sizeof(m.baris3), "Tap kartu valid");
      break;
    }
  }
}

// =====================================================
// SETUP
// =====================================================

void setup() {
  // PALING PERTAMA: solenoid mati supaya kunci tidak terbuka saat boot.
  pinMode(PIN_SOLENOID, OUTPUT);
  digitalWrite(PIN_SOLENOID, SOLENOID_MATI);

  Serial.begin(115200);
  Serial2.begin(115200, SERIAL_8N1, CAM_RX, CAM_TX);

  delay(500);

  Serial.println();
  Serial.println("==========================================");
  Serial.println("       SMARTSAFE - SYSTEM STARTUP");
  Serial.println("==========================================");

  Serial.printf("[SYSTEM] Chip: %s\n", ESP.getChipModel());
  Serial.printf("[SYSTEM] CPU: %lu MHz\n", ESP.getCpuFreqMHz());
  Serial.printf("[SYSTEM] Free heap: %lu bytes\n", ESP.getFreeHeap());
  Serial.printf("[SYSTEM] Firmware: %s\n", FIRMWARE_VERSION);

  // -----------------------------------------------
  // TFT — DIJALANKAN PALING AWAL, SAMA PERSIS DENGAN SKETCH TES
  // gfx->begin() yang membuka bus SPI (SCK 18, MISO 19, MOSI 23).
  // -----------------------------------------------

  logInfo("Menginisialisasi TFT GC9A01 (paling awal)");

  if (gfx->begin()) {
    logInfo("TFT: gfx->begin() OK");
  } else {
    logError("TFT: gfx->begin() GAGAL");
  }

  uiBegin(gfx);
  uiModel.layar = UI_BOOT;
  uiModel.ikon = IKON_GEMBOK_TUTUP;
  salinTeks(uiModel.judul, sizeof(uiModel.judul), "MEMULAI");
  uiModel.warnaAksen = UiWarna::BIRU_REDUP;
  uiModel.warnaCincin = UiWarna::BIRU_REDUP;
  uiModel.warnaCincinDasar = UiWarna::JALUR;
  uiModel.progres = 0.0f;
  salinTeks(uiModel.sub, sizeof(uiModel.sub), "Menyiapkan sensor...");
  uiRender(uiModel);
  logInfo(String("TFT: layar boot digambar (rotasi ") + TFT_ROTASI + ")");

  // -----------------------------------------------
  // GPIO
  // -----------------------------------------------

  logInfo("Inisialisasi GPIO");

  pinMode(PIN_REED, INPUT_PULLUP);

  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_LED_HIJAU, OUTPUT);
  pinMode(PIN_LED_PUTIH, OUTPUT);
#if PAKAI_LED_MERAH
  pinMode(PIN_LED_MERAH, OUTPUT);
  digitalWrite(PIN_LED_MERAH, LOW);
#endif

  digitalWrite(PIN_BUZZER, LOW);
  digitalWrite(PIN_LED_HIJAU, LOW);
  digitalWrite(PIN_LED_PUTIH, LOW);

  logInfo(String("LED status (merah) di GPIO") + PIN_LED_STATUS +
          (PAKAI_LED_MERAH ? "" : " (LED putih, PAKAI_LED_MERAH = 0)"));

  // PIN dari web (hash) dimuat sebelum tombol disiapkan.
  pinMutex = xSemaphoreCreateMutex();
  muatPinWeb();
  if (tesHashPin()) {
    logInfo("PIN: self-test SHA-256 OK");
  } else {
    logError("PIN: self-test SHA-256 GAGAL, PIN dari web tidak akan cocok!");
  }

  setupButton();

  logInfo(
    MODE_AKSES == MODE_AKSES_RFID_LALU_PIN
      ? "GPIO siap (akses: kartu LALU PIN)"
      : "GPIO siap (akses: kartu ATAU PIN)"
  );

  uiModel.progres = 0.25f;
  uiRender(uiModel);

  // -----------------------------------------------
  // SOLENOID
  // -----------------------------------------------

  Serial.println();
  logInfo("Solenoid di GPIO26: OFF (terkunci) saat startup");

  // -----------------------------------------------
  // I2C
  // -----------------------------------------------

  Serial.println();
  logInfo("Menginisialisasi bus I2C");

  Wire.begin(PIN_SDA, PIN_SCL);

  Serial.printf(
    "[I2C] SDA: GPIO%d | SCL: GPIO%d\n",
    PIN_SDA,
    PIN_SCL
  );

  logInfo("Mendeteksi sensor SHT31 di alamat 0x44");

  shtOk = sht31.begin(0x44);

  if (shtOk) {
    logInfo("SHT31 berhasil diinisialisasi");
  } else {
    logError("SHT31 tidak terdeteksi di alamat 0x44");
  }

  Serial.printf(
    "[AMBANG] Suhu %.1f..%.1f C | Lembap %.0f..%.0f %%\n",
    SUHU_MIN, SUHU_MAKS, LEMBAP_MIN, LEMBAP_MAKS
  );

  logInfo("Mendeteksi MPU6050 di alamat 0x68");

  mpuOk = mpuBegin();

  if (mpuOk) {
    logInfo("MPU6050 berhasil diinisialisasi");
    mpuKalibrasi();
  } else {
    logError("MPU6050 tidak terdeteksi di alamat 0x68");
  }

  uiModel.progres = 0.5f;
  uiRender(uiModel);

  // -----------------------------------------------
  // SPI + RFID
  // -----------------------------------------------

  Serial.println();
  logInfo("Menginisialisasi bus SPI");

  pinMode(RFID_SS, OUTPUT);
  digitalWrite(RFID_SS, HIGH);

  // SPI sudah dibuka oleh gfx->begin(); panggilan ini diabaikan
  // oleh core ESP32 jika bus sudah aktif (dibiarkan sebagai jaga-jaga).
  SPI.begin(PIN_SCK, PIN_MISO, PIN_MOSI);
  delay(10);

  Serial.printf(
    "[SPI] SCK: %d | MISO: %d | MOSI: %d\n",
    PIN_SCK,
    PIN_MISO,
    PIN_MOSI
  );

  Serial.println();
  logInfo("Menginisialisasi RFID RC522");

  rfid.PCD_Init();
  delay(50);

  byte versi = rfid.PCD_ReadRegister(MFRC522::VersionReg);

  Serial.printf("[RFID] VersionReg: 0x%02X\n", versi);

  if (versi == 0x00 || versi == 0xFF) {
    logError(
      "RFID RC522 tidak merespons dengan normal. "
      "Periksa kabel, daya, dan pin SPI. "
      "Kartu tidak bisa dipakai; PIN masih bisa."
    );
  } else {
    logInfo("RFID RC522 memberikan respons register");
  }

  uiModel.progres = 0.75f;
  uiRender(uiModel);

  // -----------------------------------------------
  // UART ESP32-CAM
  // -----------------------------------------------

  Serial.println();
  logInfo("UART2 untuk ESP32-CAM telah disiapkan");

  Serial.printf(
    "[CAM] RX: GPIO%d | TX: GPIO%d | Baud: 115200\n",
    CAM_RX,
    CAM_TX
  );

  // -----------------------------------------------
  // JARINGAN (Wi-Fi + API), jalan di Core 0
  // -----------------------------------------------

  Serial.println();
  netSetup();

  Serial.println();
  logInfo("Melakukan tes buzzer");

  beep(2, 80);

  uiModel.progres = 1.0f;
  uiRender(uiModel);

  Serial.println();
  Serial.println("==========================================");
  Serial.println("         SMARTSAFE SIAP DIGUNAKAN");
  Serial.println("==========================================");

  logInfo(String("Status SHT31: ") + (shtOk ? "OK" : "ERROR"));
  logInfo(String("Status MPU6050: ") + (mpuOk ? "OK" : "ERROR"));
  logInfo("Status awal brankas: TERKUNCI");

  lastStateLogged = -1;
  lastDoorState = -1;

  tSensor = millis() - SENSOR_MS;
  tLog = millis() - LOG_INTERVAL;
  tStandbyKedip = millis();
}

// =====================================================
// LOOP
// =====================================================

void loop() {
  unsigned long now = millis();

  bool pintuTertutup = bacaPintuTertutup();

  // -----------------------------------------------
  // LOG PERUBAHAN PINTU
  // -----------------------------------------------

  int doorState = pintuTertutup ? 1 : 0;

  if (doorState != lastDoorState) {
    // Kirim event hanya untuk perubahan nyata, bukan pembacaan pertama saat boot.
    if (lastDoorState != -1) {
      kirimEvent(pintuTertutup ? "door.closed" : "door.opened", nullptr, -1);
    }
    lastDoorState = doorState;

    Serial.printf(
      "[%lu ms] [REED] Pintu berubah: %s\n",
      millis(),
      pintuTertutup ? "TUTUP" : "BUKA"
    );
  }

  // -----------------------------------------------
  // PIN BARU DARI WEB (diset oleh task jaringan)
  // -----------------------------------------------

  if (pinWebBaruDiterapkan) {
    pinWebBaruDiterapkan = false;
    resetPinInput("PIN diganti dari web");
    if (state == TERKUNCI) {
      tampilkanOverlay(OVERLAY_INFO,
                       pinWebAktif() ? "PIN diperbarui dari web" : "Kembali ke PIN bawaan",
                       "", INFO_TAMPIL_MS);
      beep(1, 40);
    }
  }

  // -----------------------------------------------
  // INPUT: RFID
  // -----------------------------------------------

  cekRFID();

  // -----------------------------------------------
  // INPUT: BUTTON / PIN
  // -----------------------------------------------

  cekButton();

  // -----------------------------------------------
  // LOGIKA BRANKAS
  // -----------------------------------------------

  now = millis();
  pintuTertutup = bacaPintuTertutup();

  switch (state) {
    case TERKUNCI:

      if (!pintuTertutup) {
        kirimEvent("alarm.door_forced", nullptr, -1);
        picuAlarm("Pintu dibuka paksa");
      } else if (mpuOk && adaGuncangan()) {
        kirimEvent("alarm.shock", nullptr, deviasiTerakhir);
        picuAlarm("Brankas diguncang");
      } else if (pinInput.length() == 0 && !rfidMenungguPin && !overlayAktif() &&
                 polaLedStatus.sisa == 0 &&
                 now - tStandbyKedip >= STANDBY_KEDIP_INTERVAL) {
        // Standby: kedip pendek supaya kelihatan masih hidup.
        tStandbyKedip = now;
        polaMulai(polaLedStatus, 1, STANDBY_KEDIP_MS, 0);
      }

      break;

    case TERBUKA:

      if (!pintuTertutup) {
        if (!pintuPernahDibuka) {
          logInfo("Pintu mulai dibuka setelah akses valid");
        }

        pintuPernahDibuka = true;

        // Pintu sudah terbuka: solenoid tidak perlu ditahan lagi.
        if (solenoidAktif) {
          solenoidOff();
        }
      }

      if (
        pintuTertutup &&
        (
          pintuPernahDibuka ||
          now - tUnlock >= SOLENOID_PULSE_MS
        )
      ) {
        logInfo("Kondisi penguncian ulang terpenuhi");
        kunci();
      }

      break;

    case ALARM:

      if (now - tBlink >= 250) {
        tBlink = now;
        blinkOn = !blinkOn;

        digitalWrite(PIN_LED_PUTIH, blinkOn);
        digitalWrite(PIN_BUZZER, blinkOn);
#if PAKAI_LED_MERAH
        digitalWrite(PIN_LED_MERAH, blinkOn);
#endif
      }

      break;
  }

  // Saat keluar dari ALARM, pastikan LED alarm mati.
  if (state != ALARM && blinkOn) {
    blinkOn = false;
    digitalWrite(PIN_LED_PUTIH, LOW);
#if PAKAI_LED_MERAH
    digitalWrite(PIN_LED_MERAH, LOW);
#endif
  }

  // -----------------------------------------------
  // POLA LED / BUZZER (tanpa delay)
  // -----------------------------------------------

  if (state != ALARM) {
    polaUpdate(polaLedStatus);
    polaUpdate(polaBuzzer);
  }

  // -----------------------------------------------
  // PENGAMAN SOLENOID: jangan pernah aktif melebihi batas
  // -----------------------------------------------

  if (solenoidAktif && millis() - tSolenoid >= SOLENOID_PULSE_MS) {
    logWarning("SOLENOID: batas waktu tercapai, dimatikan");
    solenoidOff();
  }

  // -----------------------------------------------
  // LOG PERUBAHAN STATUS BRANKAS
  // -----------------------------------------------

  logPerubahanState();

  // -----------------------------------------------
  // PEMBACAAN SHT31 + AMBANG
  // -----------------------------------------------

  now = millis();

  if (shtOk && now - tSensor >= SENSOR_MS) {
    tSensor = now;

    suhu = sht31.readTemperature();
    lembap = sht31.readHumidity();

    if (isnan(suhu) || isnan(lembap)) {
      logError("SHT31: Gagal membaca suhu atau kelembapan");
    } else {
      Serial.printf(
        "[%lu ms] [SHT31] %.1f C | %.1f %% | Pintu: %s\n",
        millis(),
        suhu,
        lembap,
        pintuTertutup ? "TUTUP" : "BUKA"
      );
      cekAmbangLingkungan();
    }
  }

  // -----------------------------------------------
  // DIAGNOSTIK BERKALA
  // -----------------------------------------------

  now = millis();

  if (now - tLog >= LOG_INTERVAL) {
    tLog = now;
    logDiagnostik();
  }

  // -----------------------------------------------
  // TFT
  // -----------------------------------------------

  now = millis();

  if (now - tUi >= UI_INTERVAL_MS) {
    tUi = now;
    susunModelUi(uiModel);
    uiRender(uiModel);
  }

  delay(10);
}
