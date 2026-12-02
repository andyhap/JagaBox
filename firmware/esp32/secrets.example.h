#pragma once

// Copy to secrets.h and replace every value. Never commit secrets.h.

// Digits 1-4 only, as long as PIN_PANJANG in esp32.ino.
#define DEFAULT_PIN     "change-me"

// One or more cards, separated by commas, as printed in the Serial Monitor.
#define RFID_VALID_UIDS "change-me"

// Not used until the server connection (JB-008).
#define WIFI_SSID       "your-wifi-name"
#define WIFI_PASS       "your-wifi-password"
#define API_BASE_URL    "https://your-domain/api/v1"
#define DEVICE_TOKEN    "paste-the-token-shown-once-here"
