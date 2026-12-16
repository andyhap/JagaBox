import { useColorScheme } from "react-native";

// Same values as the web tokens in the root src/index.css.
const light = {
  canvas: "#F7F5F8",
  surface: "#FFFFFF",
  soft: "#F1EDF5",
  softStrong: "#E9E4EF",
  // Inside the drawn sample frames on Camera, standing in for a photo.
  frame: "#E4DDEC",
  brand: "#887BA6",
  brandDeep: "#51475F",
  brandFill: "#51475F",
  onBrand: "#FFFFFF",
  text: "#302D36",
  textSecondary: "#77727F",
  neutral: "#8C8693",
  info: "#8294B0",
  infoSoft: "#EBEFF5",
  warning: "#B9925F",
  warningSoft: "#F6EFE6",
  critical: "#BE7D8B",
  criticalSoft: "#F7ECEF",
  shadowSoft: "0 3px 7px rgba(73, 64, 84, 0.05)",
  shadowPanel: "0 6px 12px rgba(73, 64, 84, 0.08)",
  // Under the floating tab bar, deep enough to lift it off any content it passes over.
  shadowFloat: "0 10px 28px rgba(48, 40, 60, 0.16)",
  shadowMarker: "0 2px 10px rgba(73, 64, 84, 0.07)",
  // Focus: a thin, see-through brand line that blends into a soft brand shadow.
  focusLine: "rgba(136, 123, 166, 0.4)",
  shadowFocus: "0 4px 14px rgba(136, 123, 166, 0.22)",
  scrim: "rgba(48, 45, 54, 0.45)",
  danger: "#E60000",
  // Destructive text on criticalSoft, where `danger` falls under 4.5:1.
  dangerText: "#C40000",
  hero: "#51475F",
  heroText: "#FFFFFF",
  heroMuted: "rgba(255, 255, 255, 0.78)",
  heroSurface: "rgba(255, 255, 255, 0.14)",
  // Status fills on the hero, for shapes only: at least 3:1 on heroSurface too.
  heroOnline: "#8ED1AE",
  heroPartial: "#EBC98F",
  heroOffline: "#F0A9B6",
  // Sign-in backdrop, the soft lavender of the web login. The muted text keeps 4.5:1
  // against the darkest end of it, which `textSecondary` does not.
  authFrom: "#E6DFF0",
  authTo: "#FBFAFD",
  authMuted: "#5F586B",
  // Fills behind white glyphs; each keeps at least 3:1 against white.
  tile: {
    brand: "#887BA6",
    critical: "#B5667A",
    warning: "#A87A3F",
    info: "#6F84A6",
    neutral: "#8C8693",
    success: "#5A8570",
  },
};

const dark: typeof light = {
  canvas: "#16141A",
  surface: "#211E27",
  soft: "#2C2834",
  softStrong: "#363141",
  frame: "#3A3346",
  brand: "#A597C4",
  brandDeep: "#D8CFE8",
  brandFill: "#6C5F86",
  onBrand: "#FFFFFF",
  text: "#ECE8F1",
  textSecondary: "#AAA3B5",
  neutral: "#8F8999",
  info: "#96A8C6",
  infoSoft: "#262C37",
  warning: "#CBA574",
  warningSoft: "#33291E",
  critical: "#D494A2",
  criticalSoft: "#382329",
  shadowSoft: "0 3px 7px rgba(0, 0, 0, 0.3)",
  shadowPanel: "0 6px 12px rgba(0, 0, 0, 0.38)",
  shadowFloat: "0 10px 28px rgba(0, 0, 0, 0.5)",
  shadowMarker: "0 2px 10px rgba(0, 0, 0, 0.35)",
  focusLine: "rgba(165, 151, 196, 0.45)",
  shadowFocus: "0 4px 14px rgba(165, 151, 196, 0.2)",
  scrim: "rgba(0, 0, 0, 0.6)",
  danger: "#C8434F",
  dangerText: "#D494A2",
  hero: "#2C2834",
  heroText: "#FFFFFF",
  heroMuted: "rgba(255, 255, 255, 0.78)",
  heroSurface: "rgba(255, 255, 255, 0.12)",
  heroOnline: "#8ED1AE",
  heroPartial: "#EBC98F",
  heroOffline: "#F0A9B6",
  authFrom: "#2B2535",
  authTo: "#16141A",
  authMuted: "#B9B2C4",
  tile: {
    brand: "#7C6E9C",
    critical: "#B5667A",
    warning: "#A87A3F",
    info: "#6F84A6",
    neutral: "#6F6A78",
    success: "#5A8570",
  },
};

export function useColors() {
  return useColorScheme() === "dark" ? dark : light;
}
