import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";
import { Platform } from "react-native";

// iOS 26 draws the floating bars as Liquid Glass; elsewhere they are a solid surface with a
// shadow. Some iOS 26 betas lack the glass API and crash on it, which the first check rules out.
export const liquidGlass =
  Platform.OS === "ios" && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
