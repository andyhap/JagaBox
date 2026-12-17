#pragma once

// Copy to secrets.h and replace every value. Never commit secrets.h.

// Local fallback PIN, used until a Safe PIN is set from the web app and again
// after "Reset to firmware PIN". Digits 1-4 only (one per button), 4-8 long.
// Use 6 digits so it matches the length of a PIN set from the web app.
#define SAFE_PIN        "change-me"

// One or more cards, separated by commas, as printed in the Serial Monitor.
#define RFID_VALID_UIDS "change-me"

// Server connection. Use the ESP32 Controller key from
// Settings > Device Connection (jbx_dev_...), not the ESP32-CAM key.
#define WIFI_SSID       "your-wifi-name"
#define WIFI_PASS       "your-wifi-password"
#define API_BASE_URL    "https://your-domain/api/v1"
#define DEVICE_TOKEN    "paste-the-esp32-controller-token-shown-once-here"

// Optional: 0 = card OR PIN (default), 1 = card first, then PIN.
// #define MODE_AKSES 1

// 0 = HTTPS with certificate check (default). 1 = local test bench only:
// allows plain HTTP and TLS without a certificate check.
// #define ALLOW_INSECURE_LAB 1
