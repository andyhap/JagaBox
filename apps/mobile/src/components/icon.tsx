import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { PixelRatio, Platform, StyleSheet, View } from "react-native";

import { useColors } from "@/lib/colors";

const icons = {
  bell: { ios: "bell.badge.fill", android: "notifications", web: "notifications" },
  copy: { ios: "doc.on.doc", android: "content_copy", web: "content_copy" },
  eye: { ios: "eye.fill", android: "visibility", web: "visibility" },
  eyeOff: { ios: "eye.slash.fill", android: "visibility_off", web: "visibility_off" },
  faceId: { ios: "faceid", android: "face", web: "face" },
  fingerprint: { ios: "touchid", android: "fingerprint", web: "fingerprint" },
  mail: { ios: "envelope.fill", android: "mail", web: "mail" },
  key: { ios: "key.fill", android: "key", web: "key" },
  lightbulb: { ios: "lightbulb.fill", android: "lightbulb", web: "lightbulb" },
  speaker: { ios: "speaker.wave.2.fill", android: "volume_up", web: "volume_up" },
  person: { ios: "person.fill", android: "person", web: "person" },
  pulse: { ios: "waveform.path.ecg", android: "monitor_heart", web: "monitor_heart" },
  personAdd: { ios: "person.badge.plus", android: "person_add", web: "person_add" },
  signOut: { ios: "rectangle.portrait.and.arrow.right", android: "logout", web: "logout" },
  camera: { ios: "camera.fill", android: "photo_camera", web: "photo_camera" },
  check: { ios: "checkmark", android: "check", web: "check" },
  chevronDown: { ios: "chevron.down", android: "keyboard_arrow_down", web: "keyboard_arrow_down" },
  chevronLeft: { ios: "chevron.left", android: "chevron_left", web: "chevron_left" },
  chevronRight: { ios: "chevron.right", android: "chevron_right", web: "chevron_right" },
  clock: { ios: "clock.fill", android: "schedule", web: "schedule" },
  close: { ios: "xmark", android: "close", web: "close" },
  components: { ios: "cpu", android: "memory", web: "memory" },
  critical: { ios: "exclamationmark.octagon.fill", android: "report", web: "report" },
  display: { ios: "display", android: "tv", web: "tv" },
  filter: { ios: "line.3.horizontal.decrease", android: "filter_list", web: "filter_list" },
  search: { ios: "magnifyingglass", android: "search", web: "search" },
  door: { ios: "door.left.hand.closed", android: "door_front", web: "door_front" },
  doorOpen: { ios: "door.left.hand.open", android: "door_open", web: "door_open" },
  humidity: { ios: "humidity.fill", android: "humidity_percentage", web: "humidity_percentage" },
  info: { ios: "info.circle.fill", android: "info", web: "info" },
  lock: { ios: "lock.fill", android: "lock", web: "lock" },
  map: { ios: "map.fill", android: "map", web: "map" },
  movement: { ios: "waveform.path", android: "vibration", web: "vibration" },
  offline: { ios: "wifi.slash", android: "wifi_off", web: "wifi_off" },
  online: { ios: "wifi", android: "wifi", web: "wifi" },
  rfid: { ios: "wave.3.right", android: "contactless", web: "contactless" },
  switch: { ios: "switch.2", android: "toggle_on", web: "toggle_on" },
  temperature: { ios: "thermometer.medium", android: "device_thermostat", web: "device_thermostat" },
  textSize: { ios: "textformat.size", android: "format_size", web: "format_size" },
  warning: { ios: "exclamationmark.triangle.fill", android: "warning", web: "warning" },
} satisfies Record<string, SymbolViewProps["name"]>;

export type IconName = keyof typeof icons;

/**
 * Android draws a symbol as text at the left of a fixed box, so the phone's font size moves
 * it off center. This undoes the font scale and centers what is left of it.
 */
export function symbolSize(size: number) {
  if (Platform.OS === "ios") return { size };
  return {
    size: size / PixelRatio.getFontScale(),
    style: { width: size, height: size, alignItems: "center", justifyContent: "center" },
  } as const;
}

export function Icon({
  name,
  color,
  size = 20,
  weight = "medium",
}: {
  name: IconName;
  color: string;
  size?: number;
  weight?: SymbolViewProps["weight"];
}) {
  return (
    <SymbolView
      aria-hidden
      name={icons[name]}
      {...symbolSize(size)}
      tintColor={color}
      weight={weight}
      type="hierarchical"
    />
  );
}

// Small chevron like iOS list rows: light, thin and subdued.
export function Chevron() {
  const colors = useColors();

  return (
    <Icon
      name="chevronRight"
      color={colors.neutral}
      size={13}
      weight="semibold"
    />
  );
}

// Rounded square with a white glyph, like the icons in iOS Settings.
export function IconTile({
  name,
  tone = "brand",
  size = 32,
}: {
  name: IconName;
  tone?: "brand" | "critical" | "warning" | "info" | "neutral" | "success";
  size?: number;
}) {
  const colors = useColors();

  return (
    <View
      aria-hidden
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: size * 0.28,
          backgroundColor: colors.tile[tone],
        },
      ]}
    >
      <Icon name={name} color="#FFFFFF" size={size * 0.56} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: "center",
    justifyContent: "center",
    borderCurve: "continuous",
  },
});
