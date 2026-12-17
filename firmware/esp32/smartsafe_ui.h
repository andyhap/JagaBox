/*
  smartsafe_ui.h - Tampilan GC9A01 240x240 (bulat) untuk SmartSafe.

  - Tema gelap, aksen per status, font Inter (GFXfont) supaya teks tidak kotak-kotak.
  - Hanya bagian yang berubah yang digambar ulang (tanpa fillScreen tiap
    ketukan tombol), jadi tidak berkedip.
  - Modul ini tidak membaca sensor/state sendiri. Sketch utama mengisi
    UiModel, lalu memanggil uiRender(). Ini juga yang membuat tampilan bisa
    dipratinjau di PC.
*/
#pragma once

#include <Arduino_GFX_Library.h>
#include "smartsafe_fonts.h"

#define UI_RGB(r, g, b) \
  (uint16_t)((((r) & 0xF8) << 8) | (((g) & 0xFC) << 3) | ((b) >> 3))

namespace UiWarna {
const uint16_t BG          = UI_RGB(9, 12, 20);
const uint16_t PERMUKAAN   = UI_RGB(24, 30, 44);
const uint16_t JALUR       = UI_RGB(30, 38, 54);
const uint16_t TEKS        = UI_RGB(236, 240, 246);
const uint16_t REDUP       = UI_RGB(128, 138, 158);
const uint16_t BIRU        = UI_RGB(77, 144, 255);
const uint16_t BIRU_REDUP  = UI_RGB(30, 56, 104);
const uint16_t HIJAU       = UI_RGB(46, 214, 122);
const uint16_t MERAH       = UI_RGB(255, 84, 84);
const uint16_t MERAH_GELAP = UI_RGB(70, 18, 24);
const uint16_t KUNING      = UI_RGB(255, 190, 40);
const uint16_t KUNING_GELAP= UI_RGB(64, 46, 8);
}

enum UiLayar : uint8_t {
  UI_BOOT,
  UI_TERKUNCI,
  UI_TERBUKA,
  UI_ALARM,
  UI_DITOLAK,
  UI_INFO
};

enum UiIkon : uint8_t {
  IKON_GEMBOK_TUTUP,
  IKON_GEMBOK_BUKA,
  IKON_PERINGATAN,
  IKON_SILANG,
  IKON_CENTANG
};

struct UiModel {
  UiLayar  layar = UI_BOOT;
  UiIkon   ikon = IKON_GEMBOK_TUTUP;
  char     judul[16] = "SMARTSAFE";
  uint16_t warnaJudul = UiWarna::TEKS;
  uint16_t warnaAksen = UiWarna::BIRU;      // ikon + cincin

  char     sub[40] = "";
  uint16_t warnaSub = UiWarna::REDUP;

  // Baris ketiga: titik PIN (tampilTitik) atau teks.
  bool     tampilTitik = false;
  uint8_t  pinDiketik = 0;
  uint8_t  pinPanjang = 6;
  char     baris3[32] = "";
  uint16_t warnaBaris3 = UiWarna::REDUP;

  // Cincin luar: dasar penuh + busur aksen sepanjang 'progres' (0..1),
  // mulai jam 12 searah jarum jam.
  uint16_t warnaCincinDasar = UiWarna::JALUR;
  uint16_t warnaCincin = UiWarna::BIRU;
  float    progres = 1.0f;

  // Kapsul suhu/lembap di bawah.
  bool     envValid = false;
  float    suhu = NAN;
  float    lembap = NAN;
  bool     suhuWarn = false;
  bool     lembapWarn = false;

  // Titik status jaringan di header: 0 offline, 1 Wi-Fi saja, 2 server OK.
  uint8_t  net = 0;
};

// =====================================================
// Geometri (koordinat setelah rotasi, pusat 120,120)
// =====================================================

namespace UiGeo {
const int16_t CX = 120, CY = 120;
const int16_t CINCIN_LUAR = 117, CINCIN_DALAM = 111;
const int16_t HEADER_Y = 46;          // baseline
const int16_t IKON_Y = 82;            // pusat ikon
const int16_t JUDUL_Y = 134;          // baseline
const int16_t SUB_Y = 155;            // baseline
const int16_t BARIS3_Y = 172;         // pusat titik / baseline-4 teks
const int16_t KAPSUL_Y = 184, KAPSUL_H = 22;
}

static Arduino_GFX *uiGfx = nullptr;
static UiModel uiTerakhir;
static bool uiPernah = false;

// =====================================================
// Utilitas teks
// =====================================================

static int16_t uiLebarTeks(const char *s, const GFXfont *font) {
  int16_t x1, y1;
  uint16_t w, h;
  uiGfx->setFont(font);
  uiGfx->setTextSize(1);
  uiGfx->getTextBounds(s, 0, 100, &x1, &y1, &w, &h);
  return (int16_t)w + x1;   // lebar advance dari titik awal kursor
}

static void uiTeks(const char *s, int16_t x, int16_t baseline,
                   const GFXfont *font, uint16_t warna) {
  uiGfx->setFont(font);
  uiGfx->setTextSize(1);
  uiGfx->setTextColor(warna);
  uiGfx->setCursor(x, baseline);
  uiGfx->print(s);
}

static void uiTeksTengah(const char *s, int16_t baseline,
                         const GFXfont *font, uint16_t warna) {
  int16_t w = uiLebarTeks(s, font);
  uiTeks(s, UiGeo::CX - w / 2, baseline, font, warna);
}

// =====================================================
// Cincin
// =====================================================

// fillArc butuh start < end dan keduanya di 0..360.
static void uiBusur(float a0, float a1, uint16_t warna) {
  if (a1 - a0 < 0.05f) return;
  while (a0 >= 360.0f) { a0 -= 360.0f; a1 -= 360.0f; }
  if (a1 > 360.0f) {
    uiGfx->fillArc(UiGeo::CX, UiGeo::CY, UiGeo::CINCIN_LUAR, UiGeo::CINCIN_DALAM,
                   a0, 359.99f, warna);
    uiGfx->fillArc(UiGeo::CX, UiGeo::CY, UiGeo::CINCIN_LUAR, UiGeo::CINCIN_DALAM,
                   0.0f, a1 - 360.0f, warna);
  } else {
    uiGfx->fillArc(UiGeo::CX, UiGeo::CY, UiGeo::CINCIN_LUAR, UiGeo::CINCIN_DALAM,
                   a0, a1 > 359.99f ? 359.99f : a1, warna);
  }
}

static void uiGambarCincin(const UiModel &m) {
  float p = m.progres;
  if (p < 0) p = 0;
  if (p > 1) p = 1;
  const float awal = 270.0f;           // jam 12
  float batas = awal + 360.0f * p;
  uiBusur(awal, batas, m.warnaCincin);
  uiBusur(batas, awal + 360.0f, m.warnaCincinDasar);
}

// =====================================================
// Ikon (digambar dengan primitif, tanpa bitmap)
// =====================================================

static void uiGambarIkon(UiIkon ikon, uint16_t c) {
  const int16_t cx = UiGeo::CX, cy = UiGeo::IKON_Y;
  uiGfx->fillRect(cx - 32, cy - 30, 64, 58, UiWarna::BG);

  switch (ikon) {
    case IKON_GEMBOK_TUTUP:
    case IKON_GEMBOK_BUKA: {
      bool buka = (ikon == IKON_GEMBOK_BUKA);
      int16_t badanY = cy - 4;                       // atas badan gembok
      int16_t lengkungY = buka ? cy - 20 : cy - 12;  // pusat lengkung
      // Lengkung (setengah cincin atas)
      uiGfx->fillArc(cx, lengkungY, 13, 8, 180.0f, 359.99f, c);
      // Kaki kanan selalu menyambung ke badan
      uiGfx->fillRect(cx + 8, lengkungY, 5, badanY - lengkungY + 2, c);
      // Kaki kiri: tertutup = menyambung, terbuka = menggantung
      int16_t kakiKiri = buka ? 6 : (badanY - lengkungY + 2);
      uiGfx->fillRect(cx - 13, lengkungY, 5, kakiKiri, c);
      // Badan
      uiGfx->fillRoundRect(cx - 20, badanY, 40, 30, 7, c);
      // Lubang kunci
      uiGfx->fillCircle(cx, badanY + 12, 4, UiWarna::BG);
      uiGfx->fillRect(cx - 1, badanY + 14, 3, 8, UiWarna::BG);
      break;
    }
    case IKON_PERINGATAN: {
      uiGfx->fillTriangle(cx, cy - 26, cx - 28, cy + 22, cx + 28, cy + 22, c);
      uiGfx->fillRoundRect(cx - 3, cy - 10, 6, 20, 3, UiWarna::BG);
      uiGfx->fillCircle(cx, cy + 15, 3, UiWarna::BG);
      break;
    }
    case IKON_SILANG:
    case IKON_CENTANG: {
      uiGfx->fillCircle(cx, cy, 24, c);
      if (ikon == IKON_SILANG) {
        for (int8_t d = -2; d <= 2; d++) {
          uiGfx->drawLine(cx - 10 + d, cy - 10, cx + 10 + d, cy + 10, UiWarna::BG);
          uiGfx->drawLine(cx + 10 + d, cy - 10, cx - 10 + d, cy + 10, UiWarna::BG);
        }
      } else {
        for (int8_t d = -2; d <= 2; d++) {
          uiGfx->drawLine(cx - 11, cy + d, cx - 4, cy + 7 + d, UiWarna::BG);
          uiGfx->drawLine(cx - 4, cy + 7 + d, cx + 11, cy - 8 + d, UiWarna::BG);
        }
      }
      break;
    }
  }
}

// =====================================================
// Baris-baris
// =====================================================

static void uiGambarHeader(const UiModel &m) {
  const char *label = "SMARTSAFE";
  uiGfx->fillRect(60, UiGeo::HEADER_Y - 12, 120, 16, UiWarna::BG);
  int16_t w = uiLebarTeks(label, &Inter_SemiBold7pt7b);
  int16_t x = UiGeo::CX - (w + 10) / 2;
  uiTeks(label, x, UiGeo::HEADER_Y, &Inter_SemiBold7pt7b, UiWarna::REDUP);
  uint16_t c = (m.net == 2) ? UiWarna::HIJAU :
               (m.net == 1) ? UiWarna::KUNING : UiWarna::JALUR;
  uiGfx->fillCircle(x + w + 7, UiGeo::HEADER_Y - 5, 3, c);
}

static void uiGambarJudul(const UiModel &m) {
  uiGfx->fillRect(14, UiGeo::JUDUL_Y - 28, 212, 33, UiWarna::BG);
  uiTeksTengah(m.judul, UiGeo::JUDUL_Y, &Inter_Bold17pt7b, m.warnaJudul);
}

static void uiGambarSub(const UiModel &m) {
  uiGfx->fillRect(20, UiGeo::SUB_Y - 12, 200, 16, UiWarna::BG);
  uiTeksTengah(m.sub, UiGeo::SUB_Y, &Inter_Medium7pt7b, m.warnaSub);
}

static void uiGambarBaris3(const UiModel &m) {
  uiGfx->fillRect(30, UiGeo::BARIS3_Y - 9, 180, 18, UiWarna::BG);
  if (m.tampilTitik && m.pinPanjang > 0) {
    const int16_t jarak = 18;
    int16_t x0 = UiGeo::CX - (m.pinPanjang - 1) * jarak / 2;
    for (uint8_t i = 0; i < m.pinPanjang; i++) {
      int16_t x = x0 + i * jarak;
      if (i < m.pinDiketik) {
        uiGfx->fillCircle(x, UiGeo::BARIS3_Y, 5, m.warnaAksen);
      } else {
        uiGfx->drawCircle(x, UiGeo::BARIS3_Y, 5, UiWarna::REDUP);
      }
    }
  } else if (m.baris3[0]) {
    uiTeksTengah(m.baris3, UiGeo::BARIS3_Y + 4, &Inter_Medium6pt7b, m.warnaBaris3);
  }
}

static void uiGambarKapsul(const UiModel &m) {
  const int16_t w = 116, h = UiGeo::KAPSUL_H;
  const int16_t x = UiGeo::CX - w / 2, y = UiGeo::KAPSUL_Y;
  const int16_t base = y + 16;
  bool warn = m.envValid && (m.suhuWarn || m.lembapWarn);

  uiGfx->fillRect(x - 2, y - 2, w + 4, h + 4, UiWarna::BG);
  uiGfx->fillRoundRect(x, y, w, h, h / 2, warn ? UiWarna::KUNING_GELAP : UiWarna::PERMUKAAN);

  if (!m.envValid) {
    uiTeksTengah("Sensor suhu error", base - 1, &Inter_Medium6pt7b, UiWarna::REDUP);
    return;
  }

  char sSuhu[12], sLembap[10];
  snprintf(sSuhu, sizeof(sSuhu), "%.1f", m.suhu);
  snprintf(sLembap, sizeof(sLembap), "%.0f%%", m.lembap);

  const GFXfont *f = &Inter_SemiBold7pt7b;
  int16_t wSuhu = uiLebarTeks(sSuhu, f);
  int16_t wC = uiLebarTeks("C", f);
  int16_t wLembap = uiLebarTeks(sLembap, f);
  const int16_t derajat = 6, celah = 14;
  int16_t total = wSuhu + derajat + wC + celah + wLembap;
  int16_t cx = UiGeo::CX - total / 2;

  uint16_t cSuhu = m.suhuWarn ? UiWarna::KUNING : UiWarna::TEKS;
  uint16_t cLembap = m.lembapWarn ? UiWarna::KUNING : UiWarna::TEKS;

  uiTeks(sSuhu, cx, base, f, cSuhu);
  cx += wSuhu;
  uiGfx->drawCircle(cx + 3, base - 9, 2, cSuhu);
  cx += derajat;
  uiTeks("C", cx, base, f, cSuhu);
  cx += wC;
  uiGfx->fillCircle(cx + celah / 2, base - 4, 1, UiWarna::REDUP);
  cx += celah;
  uiTeks(sLembap, cx, base, f, cLembap);
}

// =====================================================
// API
// =====================================================

void uiBegin(Arduino_GFX *g) {
  uiGfx = g;
  uiPernah = false;
}

static bool uiBeda(float a, float b, float eps) {
  if (isnan(a) || isnan(b)) return isnan(a) != isnan(b);
  return fabsf(a - b) >= eps;
}

// Gambar layar sesuai model. Murah bila tidak ada yang berubah.
void uiRender(const UiModel &m) {
  if (!uiGfx) return;
  const UiModel &l = uiTerakhir;
  bool penuh = !uiPernah || m.layar != l.layar || m.ikon != l.ikon ||
               m.warnaAksen != l.warnaAksen;

  if (penuh) {
    uiGfx->fillScreen(UiWarna::BG);
    uiGambarIkon(m.ikon, m.warnaAksen);
  }

  if (penuh || m.progres != l.progres || m.warnaCincin != l.warnaCincin ||
      m.warnaCincinDasar != l.warnaCincinDasar) {
    uiGambarCincin(m);
  }
  if (penuh || m.net != l.net) uiGambarHeader(m);
  if (penuh || strcmp(m.judul, l.judul) != 0 || m.warnaJudul != l.warnaJudul) {
    uiGambarJudul(m);
  }
  if (penuh || strcmp(m.sub, l.sub) != 0 || m.warnaSub != l.warnaSub) {
    uiGambarSub(m);
  }
  if (penuh || m.tampilTitik != l.tampilTitik || m.pinDiketik != l.pinDiketik ||
      m.pinPanjang != l.pinPanjang || strcmp(m.baris3, l.baris3) != 0 ||
      m.warnaBaris3 != l.warnaBaris3) {
    uiGambarBaris3(m);
  }
  if (penuh || m.envValid != l.envValid || m.suhuWarn != l.suhuWarn ||
      m.lembapWarn != l.lembapWarn || uiBeda(m.suhu, l.suhu, 0.05f) ||
      uiBeda(m.lembap, l.lembap, 0.5f)) {
    uiGambarKapsul(m);
  }

  uiTerakhir = m;
  uiPernah = true;
}

// Paksa gambar ulang penuh pada panggilan uiRender berikutnya.
void uiPaksaUlang() {
  uiPernah = false;
}
