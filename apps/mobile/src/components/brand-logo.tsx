import { Image, useColorScheme } from "react-native";

const transparent = require("../../assets/images/logo.png");
const withBackground = require("../../assets/images/logo-with-bg.png");

// The web's logo, with the web's rule: the transparent one has dark letters that vanish on
// dark surfaces, so the dark theme shows it on its own lavender background. It is
// decorative: the product name is always written next to it.
export function BrandLogo({ size }: { size: number }) {
  const dark = useColorScheme() === "dark";

  return (
    <Image
      accessible={false}
      aria-hidden
      fadeDuration={0}
      source={dark ? withBackground : transparent}
      style={{ width: size, height: size }}
    />
  );
}
