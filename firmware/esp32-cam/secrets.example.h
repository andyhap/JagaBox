#pragma once

// Salin file ini menjadi secrets.h dan isi semua nilainya.
// JANGAN PERNAH commit secrets.h ke Git.

#define WIFI_SSID          "your-wifi-name"
#define WIFI_PASS          "your-wifi-password"

// Contoh VPS (produksi/staging): "https://your-domain/api/v1"
// Contoh lokal (uji sebelum VPS siap, aktifkan ALLOW_INSECURE_LAB = 1):
//   "http://192.168.1.10:3000/api/v1"
#define API_BASE_URL       "https://your-domain/api/v1"

// Device Key khusus komponen ESP32-CAM dari menu Settings > Device Connection (jbx_dev_...)
#define DEVICE_TOKEN       "paste-the-esp32-cam-token-shown-once-here"

// 0 = Produksi/VPS: wajib HTTPS dengan verifikasi sertifikat Root CA (ISRG Root X1 bawaan).
// 1 = Khusus meja uji lokal sebelum VPS siap: mengizinkan HTTP lokal atau TLS tanpa cek CA.
#define ALLOW_INSECURE_LAB 0
