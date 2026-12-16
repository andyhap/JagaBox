import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
// The library's own: under its KeyboardProvider the Android window no longer shrinks for
// the keyboard, so this has to move the content on both platforms.
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandLogo } from "@/components/brand-logo";
import { Text } from "@/components/text";
import { useColors } from "@/lib/colors";
import { useT } from "@/lib/i18n";

// The frame shared by the signed-out screens: a soft lavender backdrop like the web
// login, with the content straight on it and scrolling, so the keyboard never hides a
// field. There is no card: the white fields are what stand out from the backdrop.
// `header` stays pinned to the top, above the centred content, for controls such as a
// back button.
export function AuthLayout({
  children,
  header,
}: {
  children: ReactNode;
  header?: ReactNode;
}) {
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[styles.screen, { backgroundColor: colors.canvas }]}
    >
      {/* The gradient only separates the card from the page, so it stays very light. */}
      <View
        aria-hidden
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundImage: `linear-gradient(160deg, ${colors.authFrom}, ${colors.authTo})`,
          },
        ]}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: top + (header ? 8 : 28), paddingBottom: bottom + 28 },
        ]}
      >
        {header ? <View style={styles.header}>{header}</View> : null}
        <View style={styles.body}>
          <View style={styles.inner}>{children}</View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Brand mark, name and descriptor. The headline is for the sign-in screen only.
export function AuthBrand({ headline = false }: { headline?: boolean }) {
  const colors = useColors();
  const t = useT();

  return (
    <View style={styles.brand}>
      <View style={styles.identity}>
        <BrandLogo size={72} />
        <View>
          <Text style={[styles.name, { color: colors.text }]}>SmartSafe</Text>
          <Text style={[styles.descriptor, { color: colors.authMuted }]}>
            {t("auth.brand.descriptor")}
          </Text>
        </View>
      </View>

      {headline && (
        <>
          <Text
            accessibilityRole="header"
            style={[styles.headline, { color: colors.text }]}
          >
            {t("auth.brand.headline")}
          </Text>
          <Text style={[styles.copy, { color: colors.authMuted }]}>
            {t("auth.brand.copy")}
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 20,
  },
  header: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    marginBottom: 20,
  },
  body: {
    flexGrow: 1,
    justifyContent: "center",
  },
  inner: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    gap: 28,
  },
  brand: {
    gap: 18,
  },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  name: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  descriptor: {
    marginTop: 1,
    fontSize: 10.5,
    fontWeight: "600",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  headline: {
    fontSize: 36,
    lineHeight: 42,
    fontWeight: "700",
    letterSpacing: -0.8,
  },
  copy: {
    fontSize: 15,
    lineHeight: 22,
  },
});
