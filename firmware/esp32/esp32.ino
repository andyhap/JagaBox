/*
  SmartSafe - Brankas Pintar
  Board : ESP32 DevKit V1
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

  Reed Switch = D4
  Buzzer      = D25
  LED Hijau   = D13
  LED Putih   = D2

  Servo (pengunci, ganti solenoid):
    Sinyal = D26
    VCC    = Step-down 5V (BUKAN dari 5V ESP32)
    GND    = GND bersama ESP32

  Button (aktif LOW, pull-up eksternal 10k ke 3V3):
    Button 1 = D34       -> digit 1
    Button 2 = D35       -> digit 2
    Button 3 = VP (D36)  -> digit 3
    Button 4 = VN (D39)  -> digit 4

  FUNGSI BUTTON:
    - Status TERKUNCI / ALARM : input PIN 4 digit
                               (PIN benar = buka kunci / matikan alarm)
    - Status TERBUKA         : tekan button mana saja = kunci manual
                               (hanya jika pintu sudah tertutup)

  ESP32-CAM UART2:
    ESP32 RX2 = D16
    ESP32 TX2 = D17

  SERIAL MONITOR:
    Baud rate = 115200

  LIBRARY:
    - MFRC522
    - Adafruit SHT31 Library
    - GFX Library for Arduino
    - ESP32Servo
*/

#include <Wire.h>
#include <SPI.h>
#include <MFRC522.h>
#include <Arduino_GFX_Library.h>
#include "Adafruit_SHT31.h"
#include <ESP32Servo.h>
#include <math.h>
#include "secrets.h"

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
#define PIN_SERVO     26

#define PIN_BTN1      34
#define PIN_BTN2      35
#define PIN_BTN3      36
#define PIN_BTN4      39

#define CAM_RX        16
#define CAM_TX        17

// =====================================================
// PENGATURAN
// =====================================================

#define UNLOCK_WINDOW  15000
#define SENSOR_MS      2000
#define LOG_INTERVAL   1000
#define SHAKE_LIMIT    0.35
#define MAX_SALAH      3

// Servo: SESUAIKAN sudut dengan mekanik kunci brankas.
#define SERVO_KUNCI    0
#define SERVO_BUKA     90
#define SERVO_SETTLE   600   // ms, tunggu servo diam sebelum kalibrasi MPU

// Button & PIN
#define DEBOUNCE_MS    40
#define PIN_TIMEOUT    5000  // input PIN direset jika diam 5 detik
#define PIN_PANJANG    4

// PIN bawaan diatur di secrets.h. Hanya boleh berisi digit 1-4.
const String PIN_RAHASIA = DEFAULT_PIN;

// UID kartu diatur di secrets.h.
// Format harus sama dengan log UID di Serial Monitor.

String UID_VALID[] = { RFID_VALID_UIDS };

const int JUMLAH_UID =
  sizeof(UID_VALID) / sizeof(UID_VALID[0]);

// =====================================================
// WARNA RGB565
// =====================================================

#define C_HITAM  0x0000
#define C_PUTIH  0xFFFF
#define C_HIJAU  0x07E0
#define C_MERAH  0xF800
#define C_KUNING 0xFFE0
#define C_BIRU   0x041F
#define C_ABU    0x8410

// =====================================================
// OBJEK
// =====================================================

Adafruit_SHT31 sht31 = Adafruit_SHT31();

MFRC522 rfid(RFID_SS, RFID_RST);

Servo servoKunci;

Arduino_DataBus *bus = new Arduino_HWSPI(
  TFT_DC,
  TFT_CS,
  PIN_SCK,
  PIN_MOSI,
  PIN_MISO,
  &SPI,
  true
);

Arduino_GFX *gfx = new Arduino_GC9A01(
  bus,
  TFT_RST,
  0,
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
State lastDrawn = ALARM;

bool forceRedraw = true;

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

// =====================================================
// STATUS AKTUATOR
// =====================================================

bool servoTerbuka = false;
bool blinkOn = false;
bool pintuPernahDibuka = false;

int percobaanSalah = 0;
String alasanAlarm = "";

// =====================================================
// BUTTON
// =====================================================

struct Tombol {
  uint8_t pin;
  char digit;
  bool stabil;        // HIGH = lepas, LOW = ditekan
  bool lastRaw;
  unsigned long tUbah;
};

Tombol tombol[4] = {
  { PIN_BTN1, '1', HIGH, HIGH, 0 },
  { PIN_BTN2, '2', HIGH, HIGH, 0 },
  { PIN_BTN3, '3', HIGH, HIGH, 0 },
  { PIN_BTN4, '4', HIGH, HIGH, 0 }
};

String pinInput = "";

// =====================================================
// TIMER
// =====================================================

unsigned long tSensor = 0;
unsigned long tUnlock = 0;
unsigned long tBlink = 0;
unsigned long tLog = 0;
unsigned long tPin = 0;

// =====================================================
// STATUS UNTUK LOG
// =====================================================

int lastDoorState = -1;
int lastStateLogged = -1;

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
// UTILITAS BUZZER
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
// UTILITAS SERVO
// =====================================================

void servoBuka() {
  servoKunci.write(SERVO_BUKA);
  servoTerbuka = true;

  Serial.printf(
    "[%lu ms] [SERVO] BUKA (%d derajat)\n",
    millis(),
    SERVO_BUKA
  );
}

void servoTutup() {
  servoKunci.write(SERVO_KUNCI);
  servoTerbuka = false;

  Serial.printf(
    "[%lu ms] [SERVO] KUNCI (%d derajat)\n",
    millis(),
    SERVO_KUNCI
  );
}

// =====================================================
// UTILITAS TFT
// =====================================================

void teksTengah(
  const String &s,
  int y,
  int size,
  uint16_t warna
) {
  gfx->setTextSize(size);
  gfx->setTextColor(warna, C_HITAM);

  int w = s.length() * 6 * size;

  gfx->setCursor((240 - w) / 2, y);
  gfx->print(s);
}

// =====================================================
// MPU6050 TANPA LIBRARY TAMBAHAN
// =====================================================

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

bool adaGuncangan() {
  float ax, ay, az;

  if (!mpuRead(ax, ay, az)) {
    return false;
  }

  float d =
    fabs(ax - baseAx) +
    fabs(ay - baseAy) +
    fabs(az - baseAz);

  return d > SHAKE_LIMIT;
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
    "[SHT31] Suhu: %.1f C | Kelembapan: %.1f %%\n",
    suhu,
    lembap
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
// LOG STATUS AKTUATOR & BUTTON
// =====================================================

void logAktuator() {
  Serial.printf(
    "[SERVO] %s\n",
    servoTerbuka ? "BUKA" : "KUNCI"
  );

  Serial.printf(
    "[LED HIJAU] %s | [LED PUTIH] %s\n",
    digitalRead(PIN_LED_HIJAU) ? "ON" : "OFF",
    digitalRead(PIN_LED_PUTIH) ? "ON" : "OFF"
  );

  Serial.printf(
    "[BUZZER] %s\n",
    digitalRead(PIN_BUZZER) ? "ON" : "OFF"
  );
}

void logTombol() {
  Serial.printf(
    "[BUTTON] B1:%s | B2:%s | B3:%s | B4:%s | Input PIN: %d/%d\n",
    tombol[0].stabil == LOW ? "TEKAN" : "lepas",
    tombol[1].stabil == LOW ? "TEKAN" : "lepas",
    tombol[2].stabil == LOW ? "TEKAN" : "lepas",
    tombol[3].stabil == LOW ? "TEKAN" : "lepas",
    pinInput.length(),
    PIN_PANJANG
  );
}

// =====================================================
// LOG DIAGNOSTIK BERKALA
// =====================================================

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
    digitalRead(PIN_REED) == LOW ? "TUTUP" : "BUKA"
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
  logTombol();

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

  Serial.println("==========================================");
  Serial.println();
}

// =====================================================
// AKSI BRANKAS
// =====================================================

void bukaKunci() {
  logInfo("Akses valid: membuka kunci brankas");

  state = TERBUKA;

  percobaanSalah = 0;
  pintuPernahDibuka = false;
  pinInput = "";

  tUnlock = millis();

  servoBuka();

  digitalWrite(PIN_LED_HIJAU, HIGH);
  digitalWrite(PIN_LED_PUTIH, LOW);
  digitalWrite(PIN_BUZZER, LOW);

  logInfo("LED hijau ON | LED putih OFF | BUZZER OFF");

  beep(1, 120);

  logInfo("Brankas berhasil masuk status TERBUKA");
}

void kunci() {
  logInfo("Mengunci kembali brankas");

  servoTutup();

  digitalWrite(PIN_LED_HIJAU, LOW);
  logInfo("LED hijau OFF");

  // Tunggu servo selesai bergerak agar getarannya
  // tidak ikut terbaca saat kalibrasi MPU.
  delay(SERVO_SETTLE);

  if (mpuOk) {
    mpuKalibrasi();
  }

  // State diubah SETELAH kalibrasi, supaya getaran servo
  // tidak memicu alarm "Brankas diguncang".
  state = TERKUNCI;

  logInfo("Brankas terkunci");
}

void picuAlarm(const String &alasan) {
  if (state == ALARM) {
    return;
  }

  state = ALARM;
  alasanAlarm = alasan;
  pinInput = "";

  logWarning("ALARM AKTIF: " + alasan);

  // Pastikan kunci tetap tertutup saat alarm.
  if (servoTerbuka) {
    servoTutup();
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

void aksesGagal(const String &sumber) {
  percobaanSalah++;

  Serial.printf(
    "[%lu ms] [AKSES] %s DITOLAK (%d/%d)\n",
    millis(),
    sumber.c_str(),
    percobaanSalah,
    MAX_SALAH
  );

  beep(2, 80);

  if (percobaanSalah >= MAX_SALAH) {
    picuAlarm("Akses salah 3x");
  } else {
    forceRedraw = true;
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

    if (state != TERBUKA) {
      bukaKunci();
    } else {
      logInfo("RFID: Brankas sudah terbuka, tidak ada aksi");
    }
  } else {
    aksesGagal("Kartu RFID");
  }

  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
}

// =====================================================
// TFT GC9A01
// =====================================================

void gambarSensor() {
  gfx->fillRect(40, 165, 160, 30, C_HITAM);

  if (!shtOk || isnan(suhu) || isnan(lembap)) {
    teksTengah("Sensor suhu error", 172, 1, C_MERAH);
    return;
  }

  teksTengah(
    String(suhu, 1) + " C | " + String(lembap, 0) + " %",
    172,
    1,
    C_PUTIH
  );
}

void gambarPIN() {
  gfx->fillRect(40, 150, 160, 12, C_HITAM);

  if (state == TERBUKA || pinInput.length() == 0) {
    return;
  }

  String bintang = "PIN: ";

  for (unsigned int i = 0; i < pinInput.length(); i++) {
    bintang += "*";
  }

  for (unsigned int i = pinInput.length(); i < PIN_PANJANG; i++) {
    bintang += "_";
  }

  teksTengah(bintang, 152, 1, C_PUTIH);
}

void gambarLayar() {
  if (state == lastDrawn && !forceRedraw) {
    return;
  }

  lastDrawn = state;
  forceRedraw = false;

  logInfo(
    String("TFT: Menggambar tampilan ") + namaState(state)
  );

  gfx->fillScreen(C_HITAM);

  uint16_t warna =
    (state == TERKUNCI) ? C_BIRU :
    (state == TERBUKA)  ? C_HIJAU :
                          C_MERAH;

  gfx->drawCircle(120, 120, 118, warna);
  gfx->drawCircle(120, 120, 117, warna);

  teksTengah("SMARTSAFE", 45, 2, C_PUTIH);

  if (state == TERKUNCI) {
    teksTengah("TERKUNCI", 95, 3, C_BIRU);
    teksTengah("Tap kartu / input PIN", 124, 1, C_ABU);

    if (percobaanSalah > 0) {
      teksTengah(
        "Salah: " + String(percobaanSalah) + "/" + String(MAX_SALAH),
        137,
        1,
        C_KUNING
      );
    }
  } else if (state == TERBUKA) {
    teksTengah("TERBUKA", 95, 3, C_HIJAU);
    teksTengah("Akses diterima", 124, 1, C_ABU);
    teksTengah("Tekan tombol = kunci", 137, 1, C_ABU);
  } else {
    teksTengah("ALARM!", 95, 3, C_MERAH);
    teksTengah(alasanAlarm, 124, 1, C_KUNING);
    teksTengah("Tap kartu / PIN", 137, 1, C_ABU);
  }

  gambarPIN();
  gambarSensor();
}

// =====================================================
// BUTTON
// =====================================================

void cekPIN() {
  logInfo("PIN: 4 digit masuk, memeriksa...");

  bool benar = (pinInput == PIN_RAHASIA);
  pinInput = "";

  if (benar) {
    logInfo("PIN: BENAR");
    bukaKunci();
  } else {
    gambarPIN();
    aksesGagal("PIN");
  }
}

void tombolDitekan(int idx) {
  Serial.printf(
    "[%lu ms] [BUTTON] Button %d ditekan (GPIO%d)\n",
    millis(),
    idx + 1,
    tombol[idx].pin
  );

  if (state == TERBUKA) {
    // Kunci manual
    if (digitalRead(PIN_REED) == LOW) {
      logInfo("BUTTON: Kunci manual");
      kunci();
    } else {
      logWarning("BUTTON: Tutup pintu dulu sebelum mengunci");
      beep(3, 50);
    }
    return;
  }

  // TERKUNCI atau ALARM: input PIN
  pinInput += tombol[idx].digit;
  tPin = millis();

  Serial.printf(
    "[%lu ms] [PIN] Digit %d/%d masuk\n",
    millis(),
    pinInput.length(),
    PIN_PANJANG
  );

  // Bunyi klik hanya saat tidak alarm (saat alarm buzzer sudah bunyi).
  if (state == TERKUNCI) {
    beep(1, 30);
  }

  gambarPIN();

  if (pinInput.length() >= PIN_PANJANG) {
    cekPIN();
  }
}

void cekTombol() {
  unsigned long now = millis();

  for (int i = 0; i < 4; i++) {
    bool raw = digitalRead(tombol[i].pin);

    if (raw != tombol[i].lastRaw) {
      tombol[i].lastRaw = raw;
      tombol[i].tUbah = now;
    }

    if (
      now - tombol[i].tUbah >= DEBOUNCE_MS &&
      raw != tombol[i].stabil
    ) {
      tombol[i].stabil = raw;

      if (raw == LOW) {
        tombolDitekan(i);
      }
    }
  }

  // Reset input PIN jika terlalu lama diam.
  if (
    pinInput.length() > 0 &&
    millis() - tPin >= PIN_TIMEOUT
  ) {
    pinInput = "";
    logWarning("PIN: Timeout, input direset");
    gambarPIN();
  }
}

// =====================================================
// SETUP
// =====================================================

void setup() {
  Serial.begin(115200);
  Serial2.begin(115200, SERIAL_8N1, CAM_RX, CAM_TX);

  delay(500);

  Serial.println();
  Serial.println("==========================================");
  Serial.println("       SMARTSAFE - SYSTEM STARTUP");
  Serial.println("==========================================");

  Serial.printf("[SYSTEM] Chip: %s\n", ESP.getChipModel());
  Serial.printf("[SYSTEM] CPU: %u MHz\n", ESP.getCpuFreqMHz());
  Serial.printf("[SYSTEM] Free heap: %u bytes\n", ESP.getFreeHeap());

  // -----------------------------------------------
  // GPIO
  // -----------------------------------------------

  logInfo("Inisialisasi GPIO");

  pinMode(PIN_REED, INPUT_PULLUP);

  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_LED_HIJAU, OUTPUT);
  pinMode(PIN_LED_PUTIH, OUTPUT);

  digitalWrite(PIN_BUZZER, LOW);
  digitalWrite(PIN_LED_HIJAU, LOW);
  digitalWrite(PIN_LED_PUTIH, LOW);

  // GPIO34-39 input-only, tanpa pull-up internal.
  // Pull-up 10k eksternal ke 3V3 WAJIB terpasang.
  for (int i = 0; i < 4; i++) {
    pinMode(tombol[i].pin, INPUT);
    tombol[i].lastRaw = digitalRead(tombol[i].pin);
    tombol[i].stabil = tombol[i].lastRaw;

    Serial.printf(
      "[BUTTON] Button %d GPIO%d awal: %s\n",
      i + 1,
      tombol[i].pin,
      tombol[i].stabil == LOW ? "LOW (cek pull-up/wiring!)" : "HIGH (OK)"
    );
  }

  logInfo("GPIO siap");

  // -----------------------------------------------
  // SERVO
  // -----------------------------------------------

  Serial.println();
  logInfo("Inisialisasi servo di GPIO26");

  servoKunci.setPeriodHertz(50);
  servoKunci.attach(PIN_SERVO, 500, 2400);

  servoTutup();
  delay(SERVO_SETTLE);

  logInfo("Servo dipastikan posisi KUNCI saat startup");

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

  logInfo("Mendeteksi MPU6050 di alamat 0x68");

  mpuOk = mpuBegin();

  if (mpuOk) {
    logInfo("MPU6050 berhasil diinisialisasi");
    mpuKalibrasi();
  } else {
    logError("MPU6050 tidak terdeteksi di alamat 0x68");
  }

  // -----------------------------------------------
  // SPI + RFID
  // -----------------------------------------------

  Serial.println();
  logInfo("Menginisialisasi bus SPI");

  pinMode(RFID_SS, OUTPUT);
  digitalWrite(RFID_SS, HIGH);

  pinMode(TFT_CS, OUTPUT);
  digitalWrite(TFT_CS, HIGH);

  SPI.begin(PIN_SCK, PIN_MISO, PIN_MOSI);
  delay(10);

  Serial.printf(
    "[SPI] SCK: %d | MISO: %d | MOSI: %d\n",
    PIN_SCK,
    PIN_MISO,
    PIN_MOSI
  );

  logInfo("Menginisialisasi RFID RC522");

  rfid.PCD_Init();
  delay(50);

  byte versi = rfid.PCD_ReadRegister(MFRC522::VersionReg);

  Serial.printf("[RFID] VersionReg: 0x%02X\n", versi);

  if (versi == 0x00 || versi == 0xFF) {
    logError(
      "RFID RC522 tidak merespons dengan normal. "
      "Periksa kabel, daya, dan pin SPI."
    );
  } else {
    logInfo("RFID RC522 memberikan respons register");
  }

  // -----------------------------------------------
  // TFT
  // -----------------------------------------------

  Serial.println();
  logInfo("Menginisialisasi TFT GC9A01");

  gfx->begin();
  gfx->fillScreen(C_HITAM);

  logInfo(
    "Perintah inisialisasi TFT telah dijalankan; "
    "periksa tampilan fisik layar"
  );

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
  // STARTUP SELESAI
  // -----------------------------------------------

  Serial.println();
  logInfo("Melakukan tes buzzer");

  beep(2, 80);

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
}

// =====================================================
// LOOP
// =====================================================

void loop() {
  unsigned long now = millis();

  bool pintuTertutup =
    (digitalRead(PIN_REED) == LOW);

  // -----------------------------------------------
  // LOG PERUBAHAN PINTU
  // -----------------------------------------------

  int doorState = pintuTertutup ? 1 : 0;

  if (doorState != lastDoorState) {
    lastDoorState = doorState;

    Serial.printf(
      "[%lu ms] [REED] Pintu berubah: %s\n",
      millis(),
      pintuTertutup ? "TUTUP" : "BUKA"
    );
  }

  // -----------------------------------------------
  // INPUT: RFID + BUTTON
  // -----------------------------------------------

  cekRFID();
  cekTombol();

  // -----------------------------------------------
  // LOGIKA BRANKAS
  // -----------------------------------------------

  now = millis();
  pintuTertutup = (digitalRead(PIN_REED) == LOW);

  switch (state) {
    case TERKUNCI:

      if (!pintuTertutup) {
        picuAlarm("Pintu dibuka paksa");
      } else if (mpuOk && adaGuncangan()) {
        picuAlarm("Brankas diguncang");
      }

      break;

    case TERBUKA:

      if (!pintuTertutup) {
        if (!pintuPernahDibuka) {
          logInfo("Pintu mulai dibuka setelah akses valid");
        }

        pintuPernahDibuka = true;
      }

      if (
        pintuTertutup &&
        (
          pintuPernahDibuka ||
          now - tUnlock > UNLOCK_WINDOW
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
      }

      break;
  }

  // -----------------------------------------------
  // LOG PERUBAHAN STATUS BRANKAS
  // -----------------------------------------------

  logPerubahanState();

  // -----------------------------------------------
  // PEMBACAAN SHT31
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
    }

    if (state == lastDrawn && !forceRedraw) {
      gambarSensor();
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

  gambarLayar();

  delay(20);
}
